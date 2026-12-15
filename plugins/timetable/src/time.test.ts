import { describe, expect, it } from 'vitest';
import { formatRange, overlap, parseRange, snap } from './time';

describe('parseRange', () => {
  it.each([
    ['09:00-12:00', 540, 720],
    ['9:00 - 12:00', 540, 720],
    ['9h–12h30', 540, 750],
    ['9H15-10h', 555, 600],
    ['22:00-24:00', 1320, 1440],
  ])('reads %s', (text, start, end) => {
    expect(parseRange(text)).toEqual({ start, end });
  });

  it.each(['morning', '', '09:00', '12:00-09:00', '09:00-09:00', '09:75-10:00', '23:00-25:00', '9-12', '9h-10h-11h'])(
    'does not read %s',
    (text) => {
      expect(parseRange(text)).toBeNull();
    },
  );
});

it('writes a range on two digits, midnight as the end of the day', () => {
  expect(formatRange({ start: 545, end: 1440 })).toBe('09:05-24:00');
});

it('snaps to the nearest quarter of an hour', () => {
  expect([547, 548, 560].map(snap)).toEqual([540, 555, 555]);
});

it('sees an overlap, and none between two ranges that only touch', () => {
  expect(overlap({ start: 540, end: 600 }, { start: 590, end: 620 })).toBe(true);
  expect(overlap({ start: 540, end: 600 }, { start: 600, end: 620 })).toBe(false);
});
