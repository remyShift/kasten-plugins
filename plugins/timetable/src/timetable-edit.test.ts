import { describe, expect, it } from 'vitest';
import { addSlot, emptyTimetable, removeSlot, replaceSlot, slotInTheWay } from './timetable-edit';
import { readTimetable, slotsOf, type Slot } from './timetable-table';

const NOTE = `---
tags: [week]
---
# My week

| Horaire     | Lun  | Mar | Mer | Jeu | Ven | Sam | Dim |
| ----------- | ---- | --- | --- | --- | --- | --- | --- |
| 9h-12h      | Work | Work |  |  |  |  |  |
| evening     | Read |  |  |  |  |  |  |
| 18:30-19:30 | Run  |  |  |  |  |  |  |

Text after, with a | in it.
`;
const WORK = '| 9h-12h      | Work | Work |  |  |  |  |  |\n';
const RUN = '| 18:30-19:30 | Run  |  |  |  |  |  |  |\n';

const hours = (start: number, end: number) => ({ start: start * 60, end: end * 60 });
const slotsIn = (body: string) => slotsOf(readTimetable(body)!);
const slot = (body: string, text: string, column = 0): Slot =>
  slotsIn(body).find((each) => each.text === text && each.column === column)!;

describe('addSlot', () => {
  it('fills the free cell of the row with that range, spelled as the user wrote it', () => {
    const after = addSlot(NOTE, { column: 2, range: hours(9, 12), text: 'Work' });
    expect(after).toBe(NOTE.replace(WORK, '| 9h-12h      | Work | Work | Work |  |  |  |  |\n'));
  });

  it('inserts a row before the first that starts later, every other line as it was', () => {
    const after = addSlot(NOTE, { column: 1, range: hours(14, 15), text: 'Korean' });
    expect(after).toBe(NOTE.replace(RUN, `| 14:00-15:00 |  | Korean |  |  |  |  |  |\n${RUN}`));
  });

  it('inserts a longer range with the same start after the shorter one', () => {
    const after = addSlot(NOTE, { column: 6, range: hours(9, 13), text: 'Hike' });
    expect(after).toBe(NOTE.replace(RUN, `| 09:00-13:00 |  |  |  |  |  |  | Hike |\n${RUN}`));
  });

  it('adds the last row after the table, before the text that follows', () => {
    const after = addSlot(NOTE, { column: 0, range: hours(21, 22), text: 'Film' });
    expect(after).toBe(NOTE.replace(RUN, `${RUN}| 21:00-22:00 | Film |  |  |  |  |  |  |\n`));
  });

  it('writes a | as Obsidian does in a table, and reads it back', () => {
    const after = addSlot(NOTE, { column: 3, range: hours(9, 12), text: '[[Portfolio|Site]]' });
    expect(after).toContain(String.raw`[[Portfolio\|Site]]`);
    expect(slot(after, '[[Portfolio|Site]]', 3).range).toEqual(hours(9, 12));
  });

  it('completes a row whose last cells are missing', () => {
    const body = `${emptyTimetable('Time', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])}| 09:00-10:00 | Work\n`;
    const after = addSlot(body, { column: 3, range: hours(9, 10), text: 'Run' });
    expect(slotsIn(after).map(({ column, text }) => [column, text])).toEqual([
      [0, 'Work'],
      [3, 'Run'],
    ]);
  });

  it('keeps Windows line endings, and a body with no final line break', () => {
    const body = NOTE.slice(0, NOTE.indexOf('\n\nText after')).replaceAll('\n', '\r\n');
    const after = addSlot(body, { column: 0, range: hours(21, 22), text: 'Film' });
    expect(after).toBe(`${body}\r\n| 21:00-22:00 | Film |  |  |  |  |  |  |`);
  });
});

describe('removeSlot', () => {
  it('empties the cell of a row that holds another slot', () => {
    expect(removeSlot(NOTE, slot(NOTE, 'Work', 1))).toBe(
      NOTE.replace(WORK, '| 9h-12h      | Work |  |  |  |  |  |  |\n'),
    );
  });

  it('removes the row it leaves with no slot, and no other', () => {
    expect(removeSlot(NOTE, slot(NOTE, 'Run'))).toBe(NOTE.replace(RUN, ''));
  });

  it('undoes an addition at the end of a body with no final line break', () => {
    const body = NOTE.slice(0, NOTE.indexOf('\n\nText after'));
    const added = addSlot(body, { column: 0, range: hours(21, 22), text: 'Film' });
    expect(removeSlot(added, slot(added, 'Film'))).toBe(body);
  });
});

describe('replaceSlot', () => {
  it('renames a slot in its own cell', () => {
    expect(replaceSlot(NOTE, slot(NOTE, 'Run'), { column: 0, range: { start: 1110, end: 1170 }, text: 'Swim' })).toBe(
      NOTE.replace(RUN, '| 18:30-19:30 | Swim |  |  |  |  |  |  |\n'),
    );
  });

  it('moves a slot to another day in the same row', () => {
    expect(replaceSlot(NOTE, slot(NOTE, 'Run'), { column: 3, range: { start: 1110, end: 1170 }, text: 'Run' })).toBe(
      NOTE.replace(RUN, '| 18:30-19:30 |  |  |  | Run |  |  |  |\n'),
    );
  });

  it('moves the only slot of a row to another time, the row it left gone', () => {
    expect(replaceSlot(NOTE, slot(NOTE, 'Run'), { column: 0, range: hours(7, 8), text: 'Run' })).toBe(
      NOTE.replace(RUN, '').replace(WORK, `| 07:00-08:00 | Run |  |  |  |  |  |  |\n${WORK}`),
    );
  });
});

it('finds the slot in the way on the same day, never the one being moved', () => {
  const slots = slotsIn(NOTE);
  const run = slot(NOTE, 'Run');
  expect(slotInTheWay(slots, { column: 0, range: hours(11, 13) })?.text).toBe('Work');
  expect(slotInTheWay(slots, { column: 0, range: hours(12, 13) })).toBeNull();
  expect(slotInTheWay(slots, { column: 4, range: hours(9, 12) })).toBeNull();
  expect(slotInTheWay(slots, { column: 0, range: hours(18, 20) }, run)).toBeNull();
});

it('starts a note with a table that reads as a timetable with no slot', () => {
  const body = emptyTimetable('Horaire', ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']);
  expect(readTimetable(body)).toMatchObject({ days: [0, 1, 2, 3, 4, 5, 6], rows: [], unread: [] });
  expect(slotsIn(addSlot(body, { column: 0, range: hours(9, 12), text: 'Work' }))).toHaveLength(1);
});
