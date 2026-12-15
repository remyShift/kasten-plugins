import { parseRange, type Range } from './time';

/** 0 is Monday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Line {
  text: string;
  /** As written, empty on a last line with no break. */
  eol: string;
}

/** Where a slot stands in the body it was read from: meaningless in any other body. */
export interface SlotPlace {
  /** The row's line in the body, from 0. */
  line: number;
  /** The day's column, from 0, in the note's own order. */
  column: number;
}

export interface Slot extends SlotPlace {
  range: Range;
  text: string;
}

export interface Row {
  line: number;
  range: Range;
  /** One text per day, empty when the day has no slot. */
  cells: string[];
}

export interface Timetable {
  days: Weekday[];
  rows: Row[];
  /** The rows whose range or cells do not read, as written. */
  unread: string[];
  /** The last line of the table: its delimiter when it has no row. */
  lastLine: number;
}

const DAYS_PER_WEEK = 7;
const SHORT_NAME_LENGTH = 3;
const DAY_NAMES = [
  ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
  ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
];
const FENCE = /^\s*(?:```|~~~)/;
const DELIMITER_CELL = /^:?-+:?$/;
/** A `|` that closes a cell, not one written `\|` inside it. */
const CELL_BORDER = /(?<!\\)\|/;

export function linesOf(body: string): Line[] {
  return body
    .split(/(?<=\n)/)
    .filter((line) => line !== '')
    .map((line) => {
      const text = line.replace(/\r?\n$/, '');
      return { text, eol: line.slice(text.length) };
    });
}

/** The line cut at its borders: `before` and `after` are what stands outside the outer ones, if any. */
export function cutCells(text: string): { before: string[]; cells: string[]; after: string[] } {
  const parts = text.split(CELL_BORDER);
  const opens = parts.length > 1 && parts[0]?.trim() === '';
  const closes = parts.length > 1 && parts.at(-1)?.trim() === '';
  return {
    before: opens ? parts.slice(0, 1) : [],
    cells: parts.slice(opens ? 1 : 0, closes ? -1 : undefined),
    after: closes ? parts.slice(-1) : [],
  };
}

/** The first table of the body whose header is a column of any name, then the seven days. */
export function readTimetable(body: string): Timetable | null {
  const lines = linesOf(body);
  let fenced = false;
  for (const [at, { text }] of lines.entries()) {
    if (FENCE.test(text)) fenced = !fenced;
    const days = fenced ? null : daysOfHeader(text);
    if (days && isDelimiter(lines[at + 1]?.text)) return readRows(lines, at + 1, days);
  }
  return null;
}

/** In the order of the rows, then of the days. */
export function slotsOf({ rows }: Timetable): Slot[] {
  return rows.flatMap(({ line, range, cells }) =>
    cells.flatMap((text, column) => (text === '' ? [] : [{ line, column, range, text }])),
  );
}

function readRows(lines: Line[], delimiter: number, days: Weekday[]): Timetable {
  const timetable: Timetable = { days, rows: [], unread: [], lastLine: delimiter };
  for (let at = delimiter + 1; isTableRow(lines[at]?.text); at += 1) {
    const { text } = lines[at]!;
    const row = readRow(text, at);
    if (row) timetable.rows.push(row);
    else timetable.unread.push(text);
    timetable.lastLine = at;
  }
  return timetable;
}

function readRow(text: string, line: number): Row | null {
  const [label = '', ...written] = cellTexts(text);
  const range = parseRange(label);
  if (!range || written.length > DAYS_PER_WEEK) return null;
  return { line, range, cells: Array.from({ length: DAYS_PER_WEEK }, (_, column) => written[column] ?? '') };
}

const cellTexts = (text: string) => cutCells(text).cells.map((cell) => cell.trim().replaceAll(String.raw`\|`, '|'));

const isTableRow = (text: string | undefined) => text !== undefined && CELL_BORDER.test(text);

function isDelimiter(text: string | undefined): boolean {
  if (text === undefined) return false;
  const cells = cellTexts(text);
  return cells.length === DAYS_PER_WEEK + 1 && cells.every((cell) => DELIMITER_CELL.test(cell));
}

function daysOfHeader(text: string): Weekday[] | null {
  const names = cellTexts(text).slice(1);
  const days = names.map(weekdayNamed).filter((day) => day !== null);
  return names.length === DAYS_PER_WEEK && new Set(days).size === DAYS_PER_WEEK ? days : null;
}

function weekdayNamed(name: string): Weekday | null {
  const wanted = name.toLowerCase().replace(/\.$/, '');
  for (const names of DAY_NAMES) {
    const day = names.findIndex((full) => wanted === full || wanted === full.slice(0, SHORT_NAME_LENGTH));
    if (day !== -1) return day as Weekday;
  }
  return null;
}
