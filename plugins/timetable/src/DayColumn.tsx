import type { CSSProperties, ReactNode } from 'react';
import { usePlugin } from './context';
import { layDay } from './grid-layout';
import { SlotCard } from './SlotCard';
import { formatRange, MINUTES_PER_DAY, type Range } from './time';
import type { Slot, Weekday } from './timetable-table';
import { slotKey, type Drag } from './use-drag';

interface DayColumnProps {
  day: Weekday;
  column: number;
  slots: Slot[];
  tones: Map<string, number>;
  /** The current time, on today's column only. */
  now: number | null;
  drag: Drag | null;
  /** The slot its form is open on. */
  opened: Slot | null;
  onOpen: (slot: Slot) => void;
  children: ReactNode;
}

const percent = (share: number) => `${share * 100}%`;
const inDay = ({ start, end }: Range): CSSProperties => ({
  top: percent(start / MINUTES_PER_DAY),
  height: percent((end - start) / MINUTES_PER_DAY),
});

export function DayColumn({ day, column, slots, tones, now, drag, opened, onOpen, children }: DayColumnProps) {
  const { messages } = usePlugin();
  const dragged = drag?.press.slot ?? null;
  return (
    <div role="group" aria-label={messages.days[day]} className="hour-lines relative border-l border-line">
      {layDay(slots).map(({ slot, lane, lanes }) => (
        <div
          key={slotKey(slot)}
          data-slot={slotKey(slot)}
          data-dragged={dragged && slotKey(dragged) === slotKey(slot) ? '' : undefined}
          className="absolute z-1 pr-1.5 pb-0.75 pl-1 data-dragged:opacity-35"
          style={{ ...inDay(slot.range), left: percent(lane / lanes), width: percent(1 / lanes) }}
        >
          <SlotCard
            slot={slot}
            tone={tones.get(slot.text)}
            day={messages.days[day] ?? ''}
            isOpen={opened !== null && slotKey(opened) === slotKey(slot)}
            onOpen={() => onOpen(slot)}
          />
        </div>
      ))}
      {now !== null && <div className="now-line" style={{ top: percent(now / MINUTES_PER_DAY) }} />}
      {drag?.landing.column === column && <LandingPlace drag={drag} />}
      {dragged?.column === column && drag?.press.kind === 'move' && (
        <LiftedSlot drag={drag} slot={dragged} tone={tones.get(dragged.text)} />
      )}
      {children}
    </div>
  );
}

/** Where the slot goes once dropped, hatched when another is in the way. */
function LandingPlace({ drag }: { drag: Drag }) {
  return (
    <div
      data-taken={drag.blockedBy ? '' : undefined}
      className="landing pointer-events-none absolute right-1.5 left-1 z-4 px-1.5 font-grotesk text-13 font-bold"
      style={inDay(drag.landing.range)}
    >
      {formatRange(drag.landing.range)}
    </div>
  );
}

/** The slot under the pointer, not yet snapped to a quarter of an hour. */
function LiftedSlot({ drag, slot, tone }: { drag: Drag; slot: Slot; tone: number | undefined }) {
  const { start, end } = slot.range;
  const { minutes, columns } = drag.shift;
  const range = { start: start + minutes, end: end + minutes };
  return (
    <div
      aria-hidden="true"
      inert
      className="pointer-events-none absolute z-6 w-full pr-1.5 pb-0.75 pl-1"
      style={{ ...inDay(range), left: percent(columns) }}
    >
      <SlotCard
        slot={{ ...slot, range: drag.landing.range }}
        tone={tone}
        day=""
        lifted={drag.blockedBy ? 'refused' : 'free'}
        onOpen={() => {}}
      />
    </div>
  );
}
