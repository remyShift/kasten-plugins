import type { CSSProperties } from 'react';
import { usePlugin } from './context';
import { plainText, textParts } from './text-parts';
import { formatRange, formatTime, SNAP_MINUTES } from './time';
import type { Slot } from './timetable-table';

interface SlotCardProps {
  slot: Slot;
  /** Its activity's drawer colour. */
  tone: number | undefined;
  day: string;
  /** Carried by the pointer, over a place it can take or not. */
  lifted?: 'free' | 'refused';
  /** Its form is open. */
  isOpen?: boolean;
  onOpen: () => void;
}

const ONE_LINE_MINUTES = 30;
const TALL = 'pointer-events-none relative px-1.75 py-1 leading-snug';
const ONE_LINE = 'pointer-events-none relative flex h-full items-center gap-1.5 px-1.75';

/**
 * The button covers the card and the text stands over it, so a link in the text is a control of its
 * own beside the button, never inside it.
 */
export function SlotCard({ slot, tone, day, lifted, isOpen = false, onOpen }: SlotCardProps) {
  const { messages } = usePlugin();
  const length = slot.range.end - slot.range.start;
  const isOneLine = length <= ONE_LINE_MINUTES;
  return (
    <div
      className="slot-card"
      data-lifted={lifted}
      style={{ '--tone': `var(--color-drawer-${tone ?? 1})` } as CSSProperties}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-grab"
        aria-label={messages.slot(plainText(slot.text), day, formatRange(slot.range))}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={onOpen}
      />
      <div className={isOneLine ? ONE_LINE : TALL}>
        <SlotText text={slot.text} isSmall={length <= SNAP_MINUTES} />
        {length > SNAP_MINUTES && (
          <span aria-hidden="true" className="ml-auto text-12">
            {isOneLine ? formatTime(slot.range.start) : formatRange(slot.range)}
          </span>
        )}
      </div>
      <div data-resize="" className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize" />
    </div>
  );
}

function SlotText({ text, isSmall }: { text: string; isSmall: boolean }) {
  const { messages, openLink } = usePlugin();
  return (
    <p
      className={
        isSmall
          ? 'truncate font-grotesk text-11 leading-none font-bold'
          : 'truncate font-grotesk text-14 leading-snug font-bold'
      }
    >
      {textParts(text).map((part, at) =>
        part.target === undefined ? (
          <span key={at} aria-hidden="true">
            {part.text}
          </span>
        ) : (
          <button
            key={at}
            type="button"
            data-still=""
            className="pointer-events-auto cursor-pointer underline underline-offset-2"
            aria-label={messages.openLink(part.text)}
            onClick={() => openLink(part)}
          >
            {part.text}
          </button>
        ),
      )}
    </p>
  );
}
