import { describe, expect, it } from 'vitest';
import type { Properties } from './vault-types';
import {
  filterableProperties,
  filterTasks,
  NO_FILTER,
  propertyChoices,
  propertyText,
  type TaskFilter,
} from './filters';

const task = (title: string, properties: Properties) => ({ title, status: String(properties.status), properties });
const tasks = [
  task('Acme', {
    status: 'Applied',
    location: 'Remote',
    category: ['Remote', 'Freelance'],
    history: ['2026-12-08 Found'],
  }),
  task('Globex', { status: 'Found', location: 'Orléans', category: 'Lyon', parent: '[[Acme]]' }),
  task('Initech', { status: 'Found', location: 'Paris', remote: false, size: 3 }),
];

describe('filters of a pinned project', () => {
  it('shows every property the tasks have but their status, history and parent', () => {
    expect(filterableProperties(tasks)).toEqual(['category', 'location', 'remote', 'size']);
  });

  it('writes a value as the board shows it', () => {
    expect(propertyText(['a', 2, true])).toBe('a, 2, true');
    expect(propertyText('Lyon')).toBe('Lyon');
  });

  it('keeps the tasks with the status, the values and the words asked for, all of them when nothing is', () => {
    const titles = (filter: Partial<TaskFilter>) =>
      filterTasks(tasks, { ...NO_FILTER, ...filter }).map((kept) => kept.title);
    expect(titles({})).toEqual(['Acme', 'Globex', 'Initech']);
    expect(titles({ status: 'Found' })).toEqual(['Globex', 'Initech']);
    expect(titles({ choices: { category: 'Remote' } })).toEqual(['Acme']);
    expect(titles({ status: 'Found', choices: { category: 'Lyon' } })).toEqual(['Globex']);
    expect(titles({ choices: { size: '3', remote: 'false' } })).toEqual(['Initech']);
    expect(titles({ status: 'Found', text: 'paris' })).toEqual(['Initech']);
  });

  it('looks for each word in the title and the properties, whatever the case and the accents', () => {
    const titles = (text: string) => filterTasks(tasks, { ...NO_FILTER, text }).map((kept) => kept.title);
    expect(titles('  ')).toEqual(['Acme', 'Globex', 'Initech']);
    expect(titles('GLOB')).toEqual(['Globex']);
    expect(titles('orleans')).toEqual(['Globex']);
    expect(titles('lyon globex')).toEqual(['Globex']);
    expect(titles('free')).toEqual(['Acme']);
    expect(titles('lyon acme')).toEqual([]);
    expect(titles('2026-12-08'), 'the history is not looked through').toEqual([]);
  });
});

describe('the properties whose values are few enough to choose from', () => {
  const offers = (...properties: Properties[]) => properties.map((own, order) => task(`Offer ${order}`, own));

  it('gives those most tasks have, whose few values come back, list items one by one', () => {
    const choices = propertyChoices(
      offers(
        { category: 'Remote', company: 'Acme', source: 'ai' },
        { category: ['Lyon', 'Remote'], company: 'Globex', source: 'ai' },
        { category: 'Lyon', company: 'Initech', source: 'ai', site: 'Mail' },
        { category: 'Lyon', company: 'Umbrella', source: 'ai', site: 'Forum' },
        { category: '', company: 'Hooli', source: 'ai' },
      ),
    );
    expect(choices).toEqual([{ property: 'category', values: ['Lyon', 'Remote'] }]);
  });

  it('leaves out a property with too many values to be read at a glance', () => {
    const values = (count: number) =>
      Array.from({ length: count * 2 }, (_, order) => ({ city: `City ${order % count}` }));
    expect(propertyChoices(offers(...values(8))).map(({ property }) => property)).toEqual(['city']);
    expect(propertyChoices(offers(...values(9)))).toEqual([]);
  });
});
