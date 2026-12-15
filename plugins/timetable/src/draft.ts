import { slotInTheWay, type Placement } from './timetable-edit';
import type { Slot } from './timetable-table';
import { parseTime, sameRange } from './time';

/** The form's fields as typed. */
export interface Draft {
  text: string;
  column: number;
  start: string;
  end: string;
}

export type DraftProblem = { kind: 'noText' } | { kind: 'badTimes' } | { kind: 'taken'; slot: Slot };

export type CheckedDraft = { placement: Placement } | { problem: DraftProblem };

/**
 * `edited` is the slot the form changes, null for a new one. Left where it is, it may overlap another:
 * the note was edited by hand that way, and renaming it makes nothing worse.
 */
export function checkDraft(draft: Draft, slots: Slot[], edited: Slot | null): CheckedDraft {
  const text = draft.text.trim();
  if (text === '') return { problem: { kind: 'noText' } };
  const [start, end] = [parseTime(draft.start), parseTime(draft.end)];
  if (start === null || end === null || end <= start) return { problem: { kind: 'badTimes' } };
  const placement = { column: draft.column, range: { start, end }, text };
  if (edited && edited.column === placement.column && sameRange(edited.range, placement.range)) return { placement };
  const slot = slotInTheWay(slots, placement, edited ?? undefined);
  return slot ? { problem: { kind: 'taken', slot } } : { placement };
}
