import dayjs from 'dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import 'dayjs/locale/fr';

dayjs.extend(customParseFormat);
dayjs.extend(localizedFormat);
dayjs.extend(advancedFormat);

export const ISO_DAY_FORMAT = 'YYYY-MM-DD';

export function formatDate(date: Date, format: string, locale = 'en'): string {
  return dayjs(date).locale(locale).format(format);
}

/** The ISO day a text writes: by `YYYY-MM-DD` first, which Obsidian's own date property writes, then by the format. */
export function isoDayOf(text: string, format: string): string | null {
  const day = [ISO_DAY_FORMAT, format].map((known) => dayjs(text, known, true)).find((read) => read.isValid());
  return day?.format(ISO_DAY_FORMAT) ?? null;
}

export function writtenDay(isoDay: string, format: string): string {
  return dayjs(isoDay, ISO_DAY_FORMAT, true).format(format);
}

const SAMPLE_DAYS = ['2026-01-02', '2027-11-23'];

export function isDayFormat(format: string): boolean {
  return SAMPLE_DAYS.every((day) => isoDayOf(writtenDay(day, format), format) === day);
}
