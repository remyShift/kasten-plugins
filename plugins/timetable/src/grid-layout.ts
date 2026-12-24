import { slotInTheWay } from './timetable-edit';
import type { Slot } from './timetable-table';
import { MINUTES_PER_DAY, MINUTES_PER_HOUR, overlap, SNAP_MINUTES, snap, type Range } from './time';

/** Where the slots stand in the grid, and what a pointer over it means. */

export interface LaidSlot {
  slot: Slot;
  /**
   * Its name in its day from one reading to the next: its line changes when another is added above it, and a card
   * made again would lose the focus.
   */
  key: string;
  /** Its place, from 0, among the `lanes` slots drawn side by side. */
  lane: number;
  lanes: number;
}

/** One day's slots; those a hand edit made overlap share the day's width. */
export function layDay(slots: Slot[]): LaidSlot[] {
  const ordered = slots.toSorted(
    (one, other) => one.range.start - other.range.start || one.range.end - other.range.end,
  );
  return overlappingGroups(ordered)
    .flatMap(layGroup)
    .map((laid, at) => ({ ...laid, key: keyAmong(ordered, at) }));
}

/** By its start, and its place among those a hand edit made start together. */
function keyAmong(ordered: Slot[], at: number): string {
  const { start } = ordered[at]!.range;
  return `${start}-${at - ordered.findIndex(({ range }) => range.start === start)}`;
}

/** Slots linked by overlaps, even when the first and the last of them do not meet. */
function overlappingGroups(ordered: Slot[]): Slot[][] {
  const groups: Slot[][] = [];
  let groupEnd = 0;
  for (const slot of ordered) {
    const group = groups.at(-1);
    if (group && slot.range.start < groupEnd) group.push(slot);
    else groups.push([slot]);
    groupEnd = Math.max(group && slot.range.start < groupEnd ? groupEnd : 0, slot.range.end);
  }
  return groups;
}

function layGroup(group: Slot[]): Omit<LaidSlot, 'key'>[] {
  const lanes: Slot[][] = [];
  const laneOf = group.map((slot) => {
    const free = lanes.findIndex((lane) => !overlap(lane.at(-1)!.range, slot.range));
    const lane = free === -1 ? lanes.length : free;
    lanes[lane] = [...(lanes[lane] ?? []), slot];
    return lane;
  });
  return group.map((slot, at) => ({ slot, lane: laneOf[at]!, lanes: lanes.length }));
}

/** `share` is how far down the day the pointer is, from 0 to 1. */
export const minutesAt = (share: number) => Math.min(Math.max(share, 0), 1) * MINUTES_PER_DAY;

/** `share` is how far across the columns the pointer is, from 0 to 1. */
export const columnAt = (share: number, columns: number) =>
  Math.min(Math.max(Math.floor(share * columns), 0), columns - 1);

/** The hour a click offers, cut short by the next slot; null over a slot or with no room left. */
export function clickedRange(slots: Slot[], column: number, minutes: number): Range | null {
  const start = Math.min(Math.floor(minutes / SNAP_MINUTES) * SNAP_MINUTES, MINUTES_PER_DAY - SNAP_MINUTES);
  if (slotInTheWay(slots, { column, range: { start, end: start + SNAP_MINUTES } })) return null;
  const nextStarts = slots
    .filter((slot) => slot.column === column && slot.range.start > start)
    .map((slot) => slot.range.start);
  return { start, end: Math.min(start + MINUTES_PER_HOUR, MINUTES_PER_DAY, ...nextStarts) };
}

/** The range drawn between two heights, in either direction. */
export function drawnRange(from: number, to: number): Range {
  const start = Math.min(Math.floor(Math.min(from, to) / SNAP_MINUTES) * SNAP_MINUTES, MINUTES_PER_DAY - SNAP_MINUTES);
  const end = Math.ceil(Math.max(from, to) / SNAP_MINUTES) * SNAP_MINUTES;
  return { start, end: Math.max(end, start + SNAP_MINUTES) };
}

/** Keeps the length and stays inside the day. A move too short to snap anywhere leaves the range as it was. */
export function movedRange({ start, end }: Range, by: number): Range {
  if (snap(by) === 0) return { start, end };
  const length = end - start;
  const moved = Math.min(Math.max(snap(start + by), 0), MINUTES_PER_DAY - length);
  return { start: moved, end: moved + length };
}

export function resizedRange({ start, end }: Range, by: number): Range {
  if (snap(by) === 0) return { start, end };
  return { start, end: Math.min(Math.max(snap(end + by), start + SNAP_MINUTES), MINUTES_PER_DAY) };
}

export interface GridPoint {
  minutes: number;
  column: number;
}

/** What the pointer took hold of, and where. */
export type Press =
  { kind: 'move' | 'resize'; slot: Slot; at: GridPoint } | { kind: 'draw'; slot: null; at: GridPoint };

export interface Landing {
  column: number;
  range: Range;
}

/** Where a press ends up once the pointer is at `to`. */
export function landing(press: Press, to: GridPoint): Landing {
  const by = to.minutes - press.at.minutes;
  if (press.kind === 'draw') return { column: press.at.column, range: drawnRange(press.at.minutes, to.minutes) };
  if (press.kind === 'resize') return { column: press.slot.column, range: resizedRange(press.slot.range, by) };
  return { column: to.column, range: movedRange(press.slot.range, by) };
}
