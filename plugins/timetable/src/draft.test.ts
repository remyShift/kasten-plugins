import { expect, it } from 'vitest';
import { checkDraft } from './draft';
import type { Slot } from './timetable-table';

const korean: Slot = { line: 2, column: 5, range: { start: 840, end: 930 }, text: 'Korean' };
const errands: Slot = { line: 3, column: 5, range: { start: 900, end: 960 }, text: 'Errands' };
const draft = { text: 'Korean class', column: 5, start: '14:00', end: '15:30' };

it('renames a slot that a hand edit made overlap another, its time left alone', () => {
  const placement = { column: 5, range: korean.range, text: 'Korean class' };
  expect(checkDraft(draft, [korean, errands], korean)).toEqual({ placement });
});

it('refuses to move it to another overlapping time', () => {
  const checked = checkDraft({ ...draft, start: '14:30' }, [korean, errands], korean);
  expect(checked).toEqual({ problem: { kind: 'taken', slot: errands } });
});
