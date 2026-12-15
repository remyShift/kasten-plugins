import { describe, expect, it } from 'vitest';
import { readTimetable, slotsOf } from './timetable-table';

const HEADER =
  '| Horaire | Lun | Mar | Mer | Jeu | Ven | Sam | Dim |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n';

const textsOf = (body: string) => {
  const timetable = readTimetable(body);
  return timetable && slotsOf(timetable).map(({ column, text }) => [column, text]);
};

describe('finding the timetable', () => {
  it('reads the first table headed by the seven days, whatever stands around it', () => {
    const body = `# My week\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n${HEADER}| 09:00-12:00 | Work | | | | | | |\n\nAfter.\n`;
    expect(textsOf(body)).toEqual([[0, 'Work']]);
  });

  it('leaves out a table shown inside a code fence', () => {
    expect(readTimetable('```\n' + HEADER + '```\n')).toBeNull();
    expect(textsOf('```\n' + HEADER + '```\n\n' + HEADER + '| 9h-10h | Run |\n')).toEqual([[0, 'Run']]);
  });

  it.each([
    ['French in full', 'lundi | mardi | mercredi | jeudi | vendredi | samedi | dimanche', [0, 1, 2, 3, 4, 5, 6]],
    ['English, from Sunday', 'Sun | Mon | Tue | Wed | Thu | Fri | Sat', [6, 0, 1, 2, 3, 4, 5]],
    ['a trailing dot', 'Lun. | Mar. | Mer. | Jeu. | Ven. | Sam. | Dim.', [0, 1, 2, 3, 4, 5, 6]],
  ])('reads day names in %s, in their own order', (_, names, days) => {
    expect(readTimetable(`| | ${names} |\n|-|-|-|-|-|-|-|-|\n`)?.days).toEqual(days);
  });

  it.each([
    ['a day is missing', '| Time | Mon | Tue | Wed | Thu | Fri | Sat |\n|-|-|-|-|-|-|-|\n'],
    ['a day comes twice', '| Time | Mon | Mon | Wed | Thu | Fri | Sat | Sun |\n|-|-|-|-|-|-|-|-|\n'],
    ['no delimiter follows', '| Time | Mon | Tue | Wed | Thu | Fri | Sat | Sun |\nText.\n'],
    ['the note is empty', ''],
  ])('finds none when %s', (_, body) => {
    expect(readTimetable(body)).toBeNull();
  });
});

describe('reading rows', () => {
  it('reads a row with missing cells, an aliased link, and no outer borders', () => {
    const body = `${HEADER}| 09:00-12:00 | Work |\n14:00-15:00 | | [[Portfolio\\|Site]]\n`;
    expect(textsOf(body)).toEqual([
      [0, 'Work'],
      [1, '[[Portfolio|Site]]'],
    ]);
  });

  it('keeps apart the rows that do not read, and reads those after them', () => {
    const tooLong = '| 08:00-09:00 | a | b | c | d | e | f | g | h |';
    const body = `${HEADER}| morning | Walk |\n${tooLong}\n| 09:00-10:00 | Work |\n`;
    const timetable = readTimetable(body);
    expect(timetable?.unread).toEqual(['| morning | Walk |', tooLong]);
    expect(textsOf(body)).toEqual([[0, 'Work']]);
  });

  it('reads the same with Windows line endings', () => {
    expect(textsOf(`${HEADER}| 09:00-12:00 | Work |\n`.replaceAll('\n', '\r\n'))).toEqual([[0, 'Work']]);
  });
});
