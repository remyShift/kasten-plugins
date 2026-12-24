import { describe, expect, it } from 'vitest';
import {
  clickedRange,
  columnAt,
  drawnRange,
  landing,
  layDay,
  minutesAt,
  movedRange,
  resizedRange,
} from './grid-layout';
import type { Slot } from './timetable-table';

const slot = (text: string, start: number, end: number): Slot => ({
  line: start,
  column: 0,
  range: { start, end },
  text,
});

describe('layDay', () => {
  const places = (slots: Slot[]) => layDay(slots).map(({ slot: { text }, lane, lanes }) => [text, lane, lanes]);

  it('names each slot by its start, whatever its line, and tells apart those that start together', () => {
    const keys = (slots: Slot[]) => Object.fromEntries(layDay(slots).map(({ slot: { text }, key }) => [text, key]));
    const [run, swim] = [slot('run', 600, 660), slot('swim', 600, 720)];
    const { run: runKey, swim: swimKey } = keys([run, swim]);
    expect(runKey).not.toBe(swimKey);
    const pushedDown = [run, swim].map((each) => ({ ...each, line: each.line + 1 }));
    expect(keys([slot('work', 540, 600), ...pushedDown])).toMatchObject({ run: runKey, swim: swimKey });
  });

  it('gives the whole width to slots that only touch', () => {
    expect(places([slot('b', 600, 660), slot('a', 540, 600)])).toEqual([
      ['a', 0, 1],
      ['b', 0, 1],
    ]);
  });

  it('puts overlapping slots side by side, and reuses a lane once it is free', () => {
    expect(places([slot('a', 540, 720), slot('b', 540, 600), slot('c', 600, 660), slot('d', 720, 780)])).toEqual([
      ['b', 0, 2],
      ['a', 1, 2],
      ['c', 0, 2],
      ['d', 0, 1],
    ]);
  });
});

describe('a pointer over the grid', () => {
  it('gives a time and a day, held inside the grid', () => {
    expect([-0.1, 0.5, 1.2].map(minutesAt)).toEqual([0, 720, 1440]);
    expect([-0.1, 0.5, 1.2].map((share) => columnAt(share, 7))).toEqual([0, 3, 6]);
  });

  it('offers an hour where it clicks, shortened before the next slot', () => {
    const slots = [slot('a', 600, 660)];
    expect(clickedRange(slots, 0, 490)).toEqual({ start: 480, end: 540 });
    expect(clickedRange(slots, 0, 571)).toEqual({ start: 570, end: 600 });
    expect(clickedRange(slots, 1, 571)).toEqual({ start: 570, end: 630 });
    expect(clickedRange(slots, 0, 1440)).toEqual({ start: 1425, end: 1440 });
  });

  it('offers nothing over a slot, nor where less than a quarter of an hour is left', () => {
    expect(clickedRange([slot('a', 600, 660)], 0, 620)).toBeNull();
    expect(clickedRange([slot('a', 605, 660)], 0, 602)).toBeNull();
  });

  it('draws a range up or down, a quarter of an hour at least', () => {
    expect(drawnRange(541, 592)).toEqual({ start: 540, end: 600 });
    expect(drawnRange(592, 541)).toEqual({ start: 540, end: 600 });
    expect(drawnRange(541, 541)).toEqual({ start: 540, end: 555 });
    expect(drawnRange(1440, 1440)).toEqual({ start: 1425, end: 1440 });
  });
});

describe('dragging a slot', () => {
  it('moves it by quarters of an hour, its length kept, never out of the day', () => {
    expect(movedRange({ start: 545, end: 605 }, 20)).toEqual({ start: 570, end: 630 });
    expect(movedRange({ start: 540, end: 600 }, -900)).toEqual({ start: 0, end: 60 });
    expect(movedRange({ start: 540, end: 600 }, 2000)).toEqual({ start: 1380, end: 1440 });
  });

  it('leaves a range off the quarters alone when the pointer barely moved', () => {
    expect(movedRange({ start: 545, end: 605 }, 3)).toEqual({ start: 545, end: 605 });
    expect(resizedRange({ start: 545, end: 605 }, -3)).toEqual({ start: 545, end: 605 });
  });

  it('resizes it to a quarter of an hour at least, and midnight at most', () => {
    expect(resizedRange({ start: 540, end: 600 }, 31)).toEqual({ start: 540, end: 630 });
    expect(resizedRange({ start: 540, end: 600 }, -300)).toEqual({ start: 540, end: 555 });
    expect(resizedRange({ start: 540, end: 600 }, 2000)).toEqual({ start: 540, end: 1440 });
  });
});

describe('landing', () => {
  const pressed = { kind: 'move', slot: slot('a', 540, 600), at: { minutes: 560, column: 0 } } as const;

  it('moves the slot by as much as the pointer, to the day under it', () => {
    expect(landing(pressed, { minutes: 620, column: 3 })).toEqual({ column: 3, range: { start: 600, end: 660 } });
  });

  it('resizes the slot in its own day, wherever the pointer strays', () => {
    const resized = landing({ ...pressed, kind: 'resize' }, { minutes: 590, column: 3 });
    expect(resized).toEqual({ column: 0, range: { start: 540, end: 630 } });
  });

  it('draws a range in the day the pointer was pressed on', () => {
    const drawn = landing({ kind: 'draw', slot: null, at: { minutes: 541, column: 2 } }, { minutes: 592, column: 4 });
    expect(drawn).toEqual({ column: 2, range: { start: 540, end: 600 } });
  });
});
