import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { columnAt, landing, minutesAt, type GridPoint, type Landing, type Press } from './grid-layout';
import { slotInTheWay } from './timetable-edit';
import type { Slot } from './timetable-table';

/** Under this, a press is a click whose hand shook. */
const DRAG_THRESHOLD_PX = 4;

/** A pointer over the grid; `across` is how many columns from the left, in fractions of one. */
interface PointerSpot extends GridPoint {
  across: number;
}

export interface Drag {
  press: Press;
  landing: Landing;
  /** The slot already there: the drop is refused. */
  blockedBy: Slot | null;
  /** How far the pointer carried the slot, in minutes and in columns. */
  shift: { minutes: number; columns: number };
}

interface DragOptions {
  days: RefObject<HTMLElement | null>;
  columns: number;
  slots: Slot[];
  /** Called once the press becomes a drag; what it gives is called when the drag ends. */
  onStart: () => () => void;
  onDrop: (press: Press, landing: Landing) => void;
  onClickEmpty: (spot: GridPoint) => void;
}

interface Pressed {
  press: Press;
  across: number;
  clientX: number;
  clientY: number;
  release: (() => void) | null;
}

/** Dragging over the days: a slot moves, its bottom edge resizes it, an empty place draws a new one. */
export function useDrag({ days, columns, slots, onStart, onDrop, onClickEmpty }: DragOptions) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const pressed = useRef<Pressed | null>(null);

  const end = () => {
    pressed.current?.release?.();
    pressed.current = null;
    setDrag(null);
  };
  useEscape({ days, drag, cancel: end });
  // A drag cut short by the week leaving the page must not keep the note from being read again.
  useEffect(() => () => pressed.current?.release?.(), []);

  const spotOf = (event: PointerEvent) => spotIn(days.current!.getBoundingClientRect(), event, columns);

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || isStill(event.target as Element)) return;
    const { across, ...at } = spotOf(event);
    const { clientX, clientY } = event;
    pressed.current = { press: pressOn(event.target as Element, slots, at), across, clientX, clientY, release: null };
  };
  const onPointerMove = (event: PointerEvent) => {
    const held = pressed.current;
    // A finger scrolls the grid: it opens the form with a tap, and the form does what a drag does.
    if (!held || event.pointerType === 'touch') return;
    // Released out of the grid before the drag began, where no event reaches it.
    if (event.buttons === 0) return end();
    if (!held.release && !isFarFrom(held, event)) return;
    if (!held.release) {
      held.release = onStart();
      // The pointer is followed out of the grid, and its release is no click on what is under it.
      days.current!.setPointerCapture(event.pointerId);
    }
    setDrag(dragTo(held, spotOf(event), slots));
  };
  const onPointerUp = (event: PointerEvent) => {
    const held = pressed.current;
    if (!held) return;
    const spot = spotOf(event);
    end();
    if (held.release) {
      const dropped = dragTo(held, spot, slots);
      if (!dropped.blockedBy) onDrop(held.press, dropped.landing);
    } else if (held.press.kind === 'draw' && !isFarFrom(held, event)) onClickEmpty(spot);
  };
  return { drag, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: end } };
}

function spotIn(box: DOMRect, { clientX, clientY }: PointerEvent, columns: number): PointerSpot {
  const share = (clientX - box.left) / box.width;
  return {
    minutes: minutesAt((clientY - box.top) / box.height),
    column: columnAt(share, columns),
    across: share * columns,
  };
}

function dragTo({ press, across }: Pressed, spot: PointerSpot, slots: Slot[]): Drag {
  const place = landing(press, spot);
  return {
    press,
    landing: place,
    blockedBy: slotInTheWay(slots, place, press.slot ?? undefined),
    shift: { minutes: spot.minutes - press.at.minutes, columns: spot.across - across },
  };
}

interface EscapeOptions extends Pick<DragOptions, 'days'> {
  drag: Drag | null;
  cancel: () => void;
}

function useEscape({ days, drag, cancel }: EscapeOptions) {
  const isDragging = drag !== null;
  const latest = useRef(cancel);
  useEffect(() => {
    latest.current = cancel;
  });
  useEffect(() => {
    const dragWindow = days.current?.ownerDocument.defaultView;
    if (!isDragging || !dragWindow) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latest.current();
    };
    dragWindow.addEventListener('keydown', onKeyDown);
    return () => dragWindow.removeEventListener('keydown', onKeyDown);
  }, [days, isDragging]);
}

/** The form and a slot's links stand on the grid without being part of it. */
const isStill = (target: Element) => target.closest('[data-still]') !== null;

function pressOn(target: Element, slots: Slot[], at: GridPoint): Press {
  const key = target.closest<HTMLElement>('[data-slot]')?.dataset.slot;
  const slot = slots.find((each) => slotKey(each) === key);
  if (!slot) return { kind: 'draw', slot: null, at };
  return { kind: target.closest('[data-resize]') ? 'resize' : 'move', slot, at };
}

/** Which slot it is in one body; from one body to the next, its line may change. */
export const slotKey = ({ line, column }: Slot) => `${line}:${column}`;

const isFarFrom = (held: Pressed, { clientX, clientY }: PointerEvent) =>
  Math.hypot(clientX - held.clientX, clientY - held.clientY) >= DRAG_THRESHOLD_PX;
