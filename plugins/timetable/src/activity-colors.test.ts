import { expect, it } from 'vitest';
import { activityTones } from './activity-colors';

const WEEK = ['Work', 'Sport', 'Korean', 'Reading', 'Portfolio', 'Review', 'Post'];

it('gives each activity a colour of its own, up to the seven drawer colours', () => {
  const tones = activityTones([...WEEK, 'Work', 'Sport']);
  expect([...tones.values()].toSorted()).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

it('does not depend on the order of the slots, so moving one recolours nothing', () => {
  expect(activityTones(WEEK)).toEqual(activityTones(WEEK.toReversed()));
});

it('shares colours past seven activities rather than running out', () => {
  const tones = activityTones([...WEEK, 'Cooking', 'Walk']);
  expect(tones.size).toBe(9);
  expect([...tones.values()].every((tone) => tone >= 1 && tone <= 7)).toBe(true);
});
