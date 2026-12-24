import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { activityTones } from './activity-colors';
import { usePlugin } from './context';
import { DayColumn } from './DayColumn';
import { clickedRange, type Landing, type Press } from './grid-layout';
import { PageHeader } from './PageHeader';
import type { Snapshot } from './session';
import { SlotForm } from './SlotForm';
import { formatTime, MINUTES_PER_DAY, MINUTES_PER_HOUR, type Range } from './time';
import { replaceSlot } from './timetable-edit';
import { slotsOf, type Slot, type Timetable } from './timetable-table';
import { useDrag } from './use-drag';
import { useEditing } from './use-editing';

interface WeekProps {
  timetable: Timetable;
  snapshot: Snapshot;
  time: Date;
  notice: ReactNode;
}

const DAYS_PER_WEEK = 7;
const DAYS_FROM_MONDAY_TO_SUNDAY = 6;
const HOURS = Array.from({ length: MINUTES_PER_DAY / MINUTES_PER_HOUR }, (_, hour) => hour * MINUTES_PER_HOUR);

export function Week({ timetable, snapshot, time, notice }: WeekProps) {
  const { messages, session, page } = usePlugin();
  const slots = slotsOf(timetable);
  const today = timetable.days.findIndex((day) => day === weekdayOf(time));
  const minutes = time.getHours() * MINUTES_PER_HOUR + time.getMinutes();
  const editor = useEditing({ session, page, body: snapshot.body });
  const { editing } = editor;

  const addToday = () =>
    editor.open(
      null,
      { text: '', column: today, start: '', end: '' },
      { start: minutes, end: Math.min(minutes + MINUTES_PER_HOUR, MINUTES_PER_DAY) },
    );
  return (
    <>
      <PageHeader>
        <button
          type="button"
          className="btn"
          disabled={!snapshot.canUndo || editing !== null}
          onClick={() => void session.undo()}
        >
          {messages.undo}
        </button>
        <button type="button" className="btn btn-primary" onClick={addToday}>
          {messages.add}
        </button>
      </PageHeader>
      {notice}
      <Unread rows={timetable.unread} />
      <Grid {...{ timetable, slots, body: snapshot.body, today, minutes, editor }} />
    </>
  );
}

/** Monday is 0, as in the timetable; `getDay` starts on Sunday. */
const weekdayOf = (time: Date) => (time.getDay() + DAYS_FROM_MONDAY_TO_SUNDAY) % DAYS_PER_WEEK;

function Unread({ rows }: { rows: string[] }) {
  const { messages } = usePlugin();
  if (rows.length === 0) return null;
  return (
    <details className="text-14">
      <summary className="cursor-pointer text-muted">{messages.unread.count(rows.length)}</summary>
      <div className="card mt-2 px-4 py-3">
        <p>{messages.unread.hint}</p>
        <ul className="mt-2 overflow-x-auto font-code text-13 leading-code">
          {rows.map((row, at) => (
            <li key={at}>{row}</li>
          ))}
        </ul>
      </div>
    </details>
  );
}

interface GridProps {
  timetable: Timetable;
  slots: Slot[];
  body: string;
  today: number;
  minutes: number;
  editor: ReturnType<typeof useEditing>;
}

function Grid({ timetable, slots, body, today, minutes, editor }: GridProps) {
  const { messages } = usePlugin();
  const scroller = useRef<HTMLElement>(null);
  const days = useRef<HTMLDivElement>(null);
  useOpeningScroll({ scroller, days }, { today, minutes: Math.min(minutes, ...slots.map(({ range }) => range.start)) });
  const { drag, handlers, openSlot } = useGestures({ days, slots, body, editor });
  const tones = activityTones(slots.map(({ text }) => text));
  const { editing } = editor;
  return (
    <section ref={scroller} aria-label={messages.week} className="card min-h-0 flex-1 overflow-auto">
      <div className="grid grid-cols-[58px_minmax(896px,1fr)]">
        <DayNames days={timetable.days} today={today} />
        <HourNames />
        <div
          ref={days}
          data-testid="days"
          className="relative grid h-384 cursor-cell grid-cols-7 select-none"
          {...handlers}
        >
          {timetable.days.map((day, column) => (
            <DayColumn
              key={day}
              {...{ day, column, tones, drag }}
              slots={slots.filter((slot) => slot.column === column)}
              now={column === today ? minutes : null}
              opened={editing?.slot ?? null}
              onOpen={openSlot}
            >
              {editing?.first.column === column && (
                <SlotForm key={JSON.stringify(editing.first)} {...{ editor, editing, slots }} days={timetable.days} />
              )}
            </DayColumn>
          ))}
        </div>
      </div>
    </section>
  );
}

function DayNames({ days, today }: { days: Timetable['days']; today: number }) {
  const { messages } = usePlugin();
  return (
    <div className="sticky top-0 z-10 col-span-2 grid grid-cols-subgrid border-b-2 border-edge bg-card">
      <div className="col-start-2 grid grid-cols-7">
        {days.map((day, column) => (
          <h2
            key={day}
            aria-current={column === today ? 'date' : undefined}
            className="border-l border-line px-2.5 py-2 font-grotesk text-15 font-bold aria-[current=date]:bg-accent aria-[current=date]:text-on-accent"
          >
            {messages.days[day]}
          </h2>
        ))}
      </div>
    </div>
  );
}

function HourNames() {
  return (
    <div aria-hidden="true" className="sticky left-0 z-7 bg-card">
      {HOURS.map((hour) => (
        <span
          key={hour}
          className="absolute right-2 -translate-y-1/2 text-12 text-muted first:translate-y-0.5"
          style={{ top: shareOfDay(hour) }}
        >
          {formatTime(hour)}
        </span>
      ))}
    </div>
  );
}

const shareOfDay = (minutes: number) => `${(minutes / MINUTES_PER_DAY) * 100}%`;

type GestureOptions = Pick<GridProps, 'slots' | 'body' | 'editor'> & { days: RefObject<HTMLDivElement | null> };

function useGestures({ days, slots, body, editor }: GestureOptions) {
  const { session } = usePlugin();
  /** The body the dragged slot was read from: one refused meanwhile may have put it on another line. */
  const draggedFrom = useRef(body);

  const openNew = (column: number, range: Range) => {
    const [start, end] = [formatTime(range.start), formatTime(range.end)];
    editor.open(null, { text: '', column, start, end }, range);
  };
  const openSlot = (slot: Slot) => {
    const [start, end] = [formatTime(slot.range.start), formatTime(slot.range.end)];
    editor.open(slot, { text: slot.text, column: slot.column, start, end }, slot.range);
  };
  const drop = ({ slot }: Press, { column, range }: Landing) => {
    if (editor.hasTyped) return;
    if (!slot) return openNew(column, range);
    if (editor.editing) editor.close();
    const from = draggedFrom.current;
    void session.change(from, replaceSlot(from, slot, { column, range, text: slot.text }));
  };
  const { drag, handlers } = useDrag({
    days,
    columns: DAYS_PER_WEEK,
    slots,
    onStart: () => {
      draggedFrom.current = body;
      return session.hold();
    },
    onDrop: drop,
    onClickEmpty: ({ column, minutes }) => {
      if (editor.hasTyped) return;
      const range = clickedRange(slots, column, minutes);
      if (editor.editing) editor.close();
      else if (range) openNew(column, range);
    },
  });
  return { drag, handlers, openSlot };
}

interface GridElements {
  scroller: RefObject<HTMLElement | null>;
  days: RefObject<HTMLDivElement | null>;
}

/** Opens an hour above the first slot, or above now when it is earlier, and on today when the week is cut. */
function useOpeningScroll({ scroller, days }: GridElements, { today, minutes }: { today: number; minutes: number }) {
  const opening = useRef({ today, minutes });
  useLayoutEffect(() => {
    if (!scroller.current || !days.current) return;
    const { offsetHeight, offsetWidth } = days.current;
    const from = opening.current;
    scroller.current.scrollTo({
      top: ((from.minutes - MINUTES_PER_HOUR) / MINUTES_PER_DAY) * offsetHeight,
      left: (from.today / DAYS_PER_WEEK) * offsetWidth,
    });
  }, [scroller, days]);
}
