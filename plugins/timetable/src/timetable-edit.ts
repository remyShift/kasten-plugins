import { formatRange, overlap, sameRange, type Range } from './time';
import {
  cutCells,
  linesOf,
  readTimetable,
  type Line,
  type Slot,
  type SlotPlace,
  type Timetable,
} from './timetable-table';

/**
 * Changes to the timetable, from a note's body to its body. Each touches as few lines as it can: the
 * note is the user's, and Obsidian's git history shows every line rewritten.
 */

/** What a slot should be: its day's column, its range and its text, on one line. */
export interface Placement {
  column: number;
  range: Range;
  text: string;
}

interface OpenTable {
  lines: Line[];
  timetable: Timetable;
}

const COLUMNS = 8;

export function emptyTimetable(heading: string, dayNames: string[]): string {
  return [[heading, ...dayNames], Array<string>(COLUMNS).fill('---')]
    .map((cells) => `| ${cells.join(' | ')} |\n`)
    .join('');
}

export function addSlot(body: string, placement: Placement): string {
  const table = openTable(body);
  place(table, placement);
  return bodyOf(table.lines);
}

export function removeSlot(body: string, slot: SlotPlace): string {
  const table = openTable(body);
  const row = clearCell(table, slot);
  return bodyOf(withoutEmptied(table.lines, row));
}

/** Moves, resizes or renames a slot: its old cell is freed first, so it may land in its own row. */
export function replaceSlot(body: string, slot: SlotPlace, placement: Placement): string {
  const table = openTable(body);
  const row = rowAt(table, slot);
  if (slot.column === placement.column && sameRange(row.range, placement.range)) {
    const line = table.lines[slot.line]!;
    line.text = withCell(line.text, slot.column, placement.text);
    return bodyOf(table.lines);
  }
  const source = clearCell(table, slot);
  place(table, placement);
  return bodyOf(withoutEmptied(table.lines, source));
}

/** The slot a placement would overlap, `moved` being the one it replaces. */
export function slotInTheWay(slots: Slot[], placement: Omit<Placement, 'text'>, moved?: SlotPlace): Slot | null {
  return (
    slots.find(
      (slot) =>
        slot.column === placement.column &&
        !(slot.line === moved?.line && slot.column === moved.column) &&
        overlap(slot.range, placement.range),
    ) ?? null
  );
}

function openTable(body: string): OpenTable {
  const timetable = readTimetable(body);
  if (!timetable) throw new Error('The body holds no timetable');
  return { lines: linesOf(body), timetable };
}

const bodyOf = (lines: Line[]) => lines.map(({ text, eol }) => text + eol).join('');

function rowAt({ timetable }: OpenTable, { line }: SlotPlace) {
  const row = timetable.rows.find((each) => each.line === line);
  if (!row) throw new Error(`No row of the timetable at line ${line}`);
  return row;
}

/** Frees the slot's cell and gives its line, which may be left with no slot. */
function clearCell(table: OpenTable, slot: SlotPlace): Line {
  rowAt(table, slot).cells[slot.column] = '';
  const line = table.lines[slot.line]!;
  line.text = withCell(line.text, slot.column, '');
  return line;
}

function withoutEmptied(lines: Line[], row: Line): Line[] {
  const [, ...days] = cutCells(row.text).cells;
  if (days.some((cell) => cell.trim() !== '')) return lines;
  const at = lines.indexOf(row);
  const kept = lines.toSpliced(at, 1);
  // The body ended without a line break: it still does.
  const last = kept.at(-1);
  if (row.eol === '' && last) last.eol = '';
  return kept;
}

function place({ lines, timetable }: OpenTable, { column, range, text }: Placement): void {
  const free = timetable.rows.find((row) => sameRange(row.range, range) && row.cells[column] === '');
  if (free) {
    const line = lines[free.line]!;
    line.text = withCell(line.text, column, text);
    return;
  }
  const next = timetable.rows.find((row) => startsAfter(row.range, range));
  insertRow(
    lines,
    next?.line ?? timetable.lastLine + 1,
    withCell(`| ${formatRange(range)} |${'  |'.repeat(COLUMNS - 1)}`, column, text),
  );
}

const startsAfter = (one: Range, other: Range) =>
  one.start > other.start || (one.start === other.start && one.end > other.end);

function insertRow(lines: Line[], at: number, text: string): void {
  const above = lines[at - 1]!;
  const eol = above.eol;
  // The table closed a body with no final line break: the new row now does.
  if (eol === '') above.eol = lines[0]?.eol || '\n';
  lines.splice(at, 0, { text, eol });
}

/** The line with one day's cell rewritten, the others byte for byte; cells the row left out are added. */
function withCell(line: string, column: number, text: string): string {
  const { before, cells, after } = cutCells(line);
  const at = column + 1;
  const added = Array<string>(Math.max(0, at + 1 - cells.length)).fill('  ');
  const written = [...cells, ...added];
  written[at] = text === '' ? '  ' : ` ${text.replaceAll('|', String.raw`\|`)} `;
  return [...before, ...written, ...(after.length > 0 ? after : [''])].join('|');
}
