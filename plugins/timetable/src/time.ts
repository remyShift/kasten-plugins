/** Minutes since midnight; `end` may be the next midnight. */
export interface Range {
  start: number;
  end: number;
}

export const MINUTES_PER_HOUR = 60;
export const MINUTES_PER_DAY = 1440;
/** What a gesture snaps to, and the shortest slot it makes. */
export const SNAP_MINUTES = 15;

const TIME_DIGITS = 2;
/** `09:00`, `9:00`, `9h` or `9h30`. */
const TIME = /^(\d{1,2})(?::(\d{2})|h(\d{2})?)$/i;
const RANGE_SEPARATOR = /\s*[-–]\s*/;

export function parseTime(text: string): number | null {
  const match = TIME.exec(text.trim());
  if (!match) return null;
  const minutes = Number(match[2] ?? match[3] ?? 0);
  if (minutes >= MINUTES_PER_HOUR) return null;
  const total = Number(match[1]) * MINUTES_PER_HOUR + minutes;
  return total <= MINUTES_PER_DAY ? total : null;
}

export function parseRange(text: string): Range | null {
  const [start, end, ...others] = text.trim().split(RANGE_SEPARATOR).map(parseTime);
  if (start == null || end == null || others.length > 0 || end <= start) return null;
  return { start, end };
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  return [hours, minutes % MINUTES_PER_HOUR].map((part) => String(part).padStart(TIME_DIGITS, '0')).join(':');
}

export const formatRange = ({ start, end }: Range) => `${formatTime(start)}-${formatTime(end)}`;

export const snap = (minutes: number) => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;

export const sameRange = (one: Range, other: Range) => one.start === other.start && one.end === other.end;

export const overlap = (one: Range, other: Range) => one.start < other.end && other.start < one.end;
