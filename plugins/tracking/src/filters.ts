import type { PropertyValue, Task } from './vault-types';
import { compareText } from './text-order';

type Filterable = Pick<Task, 'title' | 'status' | 'properties'>;

export interface TaskFilter {
  status: string | null;
  /** The value picked for a property, by property. */
  choices: Record<string, string>;
  text: string;
}

export interface PropertyChoice {
  property: string;
  values: string[];
}

export const NO_FILTER: TaskFilter = { status: null, choices: {}, text: '' };

const MOST_VALUES_AT_A_GLANCE = 8;
const HALF = 0.5;

export const APP_PROPERTIES = new Set(['status', 'history', 'parent']);

export function propertyText(value: PropertyValue): string {
  return items(value).join(', ');
}

export function filterableProperties(tasks: Pick<Task, 'properties'>[]): string[] {
  return sorted(
    new Set(tasks.flatMap((task) => Object.keys(task.properties).filter((key) => !APP_PROPERTIES.has(key)))),
  );
}

/** A property that tells the tasks apart in a few groups: most have it, and its values come back from one to another. */
export function propertyChoices(tasks: Filterable[]): PropertyChoice[] {
  return filterableProperties(tasks).flatMap((property) => {
    const written = tasks.map((task) => valuesOf(task, property)).filter((values) => values.length > 0);
    const values = sorted(new Set(written.flat()));
    const isShared = written.length >= tasks.length * HALF && values.length <= written.length * HALF;
    return isShared && values.length > 1 && values.length <= MOST_VALUES_AT_A_GLANCE ? [{ property, values }] : [];
  });
}

export function isFiltering({ status, choices, text }: TaskFilter): boolean {
  return status !== null || Object.keys(choices).length > 0 || text.trim() !== '';
}

export function filterTasks<T extends Filterable>(tasks: T[], { status, choices, text }: TaskFilter): T[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return tasks.filter(
    (task) =>
      (status === null || task.status === status) &&
      Object.entries(choices).every(([property, value]) => valuesOf(task, property).includes(value)) &&
      holdsAll(task, words),
  );
}

function holdsAll(task: Filterable, words: string[]): boolean {
  if (words.length === 0) return true;
  const own = filterableProperties([task]).flatMap((property) => valuesOf(task, property));
  const text = plain([task.title, ...own].join('\n'));
  return words.every((word) => text.includes(word));
}

/** Without case or accents: `orleans` finds `Orléans`. */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function valuesOf(task: Pick<Task, 'properties'>, property: string): string[] {
  return items(task.properties[property]).filter((value) => value.trim() !== '');
}

function items(value: PropertyValue | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value.flatMap(items) : [String(value)];
}

function sorted(values: Iterable<string>): string[] {
  return [...values].toSorted(compareText);
}
