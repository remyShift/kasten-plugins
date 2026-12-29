import { describe, expect, it } from 'vitest';
import { trackingOf, pickView, type Listing } from './model';
import type { Properties } from './vault-types';

const TODAY = new Date(2026, 11, 12, 9);
const MODIFIED = new Date(2026, 11, 10, 15).getTime();

const note = (path: string, properties: Properties) => ({
  path,
  title: path.split('/').pop()!.replace(/\.md$/, ''),
  properties,
  modified: MODIFIED,
});

const LISTING: Listing = {
  statuses: ['Found', 'Applied', 'Interview'],
  notes: [
    note('Jobs/Jobs.md', {
      columns: ['Found', 'Applied', 'Interview'],
      followUp: ['Applied: 3'],
      colors: ['Found: blue'],
    }),
    note('Jobs/globex.md', { status: 'Found', history: ['2026-12-10 Found'] }),
    note('Jobs/Acme.md', { status: 'Applied', history: ['2026-12-01 Found', '2026-12-02 Applied'] }),
    note('Jobs/Numbered.md', { status: 3 }),
    note('Jobs/Blank.md', { status: '  ' }),
    note('Jobs/Plain note.md', { company: 'Initech' }),
  ],
};

describe('trackingOf', () => {
  it('keeps the notes with a status as tasks, ordered by title, the project note and blank statuses left out', () => {
    const tracking = trackingOf(LISTING, 'Jobs', TODAY);
    expect(tracking.tasks.map(({ title, status, rawStatus }) => [title, status, rawStatus])).toEqual([
      ['Acme', 'Applied', 'Applied'],
      ['globex', 'Found', 'Found'],
      ['Numbered', '3', 3],
    ]);
  });

  it('says which property dates a task from its status, and in which format, as the project note does', () => {
    const [projectNote, ...others] = LISTING.notes;
    const dated = {
      ...projectNote!,
      properties: { ...projectNote!.properties, dates: ['Applied: sent'], dateFormat: 'DD-MM-YYYY' },
    };
    const { tasks } = trackingOf({ ...LISTING, notes: [dated, ...others] }, 'Jobs', TODAY);
    expect(tasks.map(({ title, statusDate }) => [title, statusDate])).toEqual([
      ['Acme', { property: 'sent', format: 'DD-MM-YYYY' }],
      ['globex', null],
      ['Numbered', null],
    ]);
  });

  it('dates each task by its note’s last change, in the reader’s own day', () => {
    expect(trackingOf(LISTING, 'Jobs', TODAY).tasks[0]?.modified).toBe('2026-12-10');
  });

  it("reads the project note's views, follow-ups and colours, and counts the tasks by status", () => {
    const tracking = trackingOf(LISTING, 'Jobs', TODAY);
    expect(tracking.project).toEqual({ name: 'Jobs', folder: 'Jobs', note: 'Jobs/Jobs.md' });
    expect(tracking.views).toEqual(['arrivals', 'history', 'followUps']);
    expect(tracking.followUp).toEqual({ Applied: 3 });
    expect(tracking.colors.Found).toBe('var(--color-drawer-2)');
    expect(tracking.counts).toEqual([
      { status: 'Found', count: 1 },
      { status: 'Applied', count: 1 },
      { status: 'Interview', count: 0 },
    ]);
    expect(tracking.followUps.map(({ task, days }) => [task.title, days])).toEqual([['Acme', 10]]);
  });

  it('lists the notes it leaves out for want of a status it can read, never the project note', () => {
    const listed = { ...LISTING, notes: [...LISTING.notes, note('Jobs/Listed.md', { status: ['Found'] })] };
    expect(trackingOf(listed, 'Jobs', TODAY).withoutStatus).toEqual([
      { path: 'Jobs/Blank.md', title: 'Blank' },
      { path: 'Jobs/Listed.md', title: 'Listed' },
      { path: 'Jobs/Plain note.md', title: 'Plain note' },
    ]);
  });

  it('leaves Kasten’s default columns nothing uses out of the counts, and still offers them all', () => {
    const statuses = ['To do', 'In progress', 'Done', 'Lead', 'Won'];
    const notes = [note('Clients/Ana.md', { status: 'Lead' }), note('Clients/Bo.md', { status: 'Won' })];
    const counted = (listing: Listing) => trackingOf(listing, 'Clients', TODAY).counts.map(({ status }) => status);
    expect(counted({ statuses, notes })).toEqual(['Lead', 'Won']);
    expect(trackingOf({ statuses, notes }, 'Clients', TODAY).columns).toEqual(statuses);
    const empty = note('Clients/Clients.md', { columns: [' '] });
    expect(counted({ statuses, notes: [...notes, empty] }), 'as Kasten reads a list of blanks').toEqual([
      'Lead',
      'Won',
    ]);
  });

  it('counts every column the user named, in the project note or in the config', () => {
    const counted = (statuses: string[], notes: Listing['notes']) =>
      trackingOf({ statuses, notes }, 'Clients', TODAY).counts.map(({ status }) => status);
    const lead = note('Clients/Ana.md', { status: 'Lead' });
    const inConfig = ['Lead', 'Contacted', 'Won', 'Lost'];
    expect(counted(inConfig, [lead]), 'the config’s').toEqual(inConfig);
    const longer = ['To do', 'In progress', 'Done', 'Shipped'];
    expect(counted(longer, [note('Clients/Bo.md', { status: 'Done' })]), 'defaults with one more').toEqual(longer);
    const named = ['To do', 'In progress', 'Done'];
    const projectNote = note('Clients/Clients.md', { columns: named });
    expect(counted([...named, 'Lead'], [projectNote, lead]), 'the project note’s').toEqual([...named, 'Lead']);
  });

  it('has no project for a folder with no note, and says which note would set its columns', () => {
    const tracking = trackingOf({ statuses: ['To do', 'Done'], notes: [] }, 'Hunt/Offers', TODAY);
    expect(tracking.project).toBeNull();
    expect(tracking.expectedNote).toBe('Hunt/Offers/Offers.md');
    expect(tracking.columns).toEqual(['To do', 'Done']);
    expect(tracking.counts, 'no count stamps, as on the pinned tab').toEqual([]);
    expect(tracking.views).toEqual(['arrivals', 'history']);
  });

  it('reads a history written in the vault’s format, which Kasten gives, or the project note', () => {
    const [projectNote] = LISTING.notes;
    const acme = note('Jobs/Acme.md', { status: 'Applied', history: ['01-12-2026 Found', '02-12-2026 Applied'] });
    const read = (listing: Partial<Listing>, format?: string) => {
      const properties = { ...projectNote!.properties, ...(format ? { dateFormat: format } : {}) };
      return trackingOf({ ...LISTING, notes: [{ ...projectNote!, properties }, acme], ...listing }, 'Jobs', TODAY);
    };
    const days = ({ tasks }: ReturnType<typeof read>) => tasks[0]?.history.map(({ day }) => day);
    expect(days(read({ dateFormat: 'DD-MM-YYYY' }))).toEqual(['2026-12-01', '2026-12-02']);
    expect(days(read({}, 'DD-MM-YYYY'))).toEqual(['2026-12-01', '2026-12-02']);
    expect(days(read({ dateFormat: 'MM-DD-YYYY' }, 'DD-MM-YYYY')), 'Kasten writes it in the vault’s format').toEqual([
      '2026-01-12',
      '2026-02-12',
    ]);
    expect(days(read({ dateFormat: 'YYYY-MM-DD' }, 'DD-MM-YYYY')), 'YYYY-MM-DD is read anyway').toEqual([
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(read({ dateFormat: 'DD-MM-YYYY' }).followUps.map(({ since, dated }) => [since, dated])).toEqual([
      ['2026-12-02', true],
    ]);
    expect(days(read({})), 'no format known: nothing is guessed').toEqual([]);
  });

  it('writes the date of a status in the vault’s format when the project note names none', () => {
    const [projectNote, ...others] = LISTING.notes;
    const dated = { ...projectNote!, properties: { ...projectNote!.properties, dates: ['Applied: sent'] } };
    const { tasks } = trackingOf({ ...LISTING, dateFormat: 'DD/MM/YYYY', notes: [dated, ...others] }, 'Jobs', TODAY);
    expect(tasks[0]?.statusDate).toEqual({ property: 'sent', format: 'DD/MM/YYYY' });
  });
});

describe('pickView', () => {
  it("takes the view asked for when it is offered, else the project note's", () => {
    const tracking = trackingOf(LISTING, 'Jobs', TODAY);
    expect(pickView(tracking, 'history')).toBe('history');
    expect(pickView(tracking, null)).toBe('arrivals');
    expect(pickView({ ...tracking, views: ['arrivals', 'history'] }, 'followUps')).toBe('arrivals');
  });
});
