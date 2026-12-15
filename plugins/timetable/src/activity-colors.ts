/** How many drawer colours `init` gives: `drawer-1` to `drawer-7`. */
const DRAWER_COLORS = 7;
const HASH_FACTOR = 31;

/**
 * A drawer colour, from 1, for each activity, a slot's text. Each activity starts from a colour of
 * its own name and takes the next free one, so adding an activity leaves most others their colour,
 * and moving a slot recolours nothing.
 */
export function activityTones(texts: string[]): Map<string, number> {
  const tones = new Map<string, number>();
  for (const text of [...new Set(texts)].toSorted()) {
    const taken = new Set(tones.values());
    const first = hashOf(text) % DRAWER_COLORS;
    const tried = Array.from({ length: DRAWER_COLORS }, (_, step) => ((first + step) % DRAWER_COLORS) + 1);
    tones.set(text, tried.find((tone) => !taken.has(tone)) ?? first + 1);
  }
  return tones;
}

function hashOf(text: string): number {
  let hash = 0;
  for (const char of text) hash = (hash * HASH_FACTOR + char.codePointAt(0)!) % Number.MAX_SAFE_INTEGER;
  return hash;
}
