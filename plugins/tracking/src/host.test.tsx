// @vitest-environment jsdom
import { act, cleanup, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { App, readFolder, type Answer, type Kasten, type Request } from './host';
import { en } from './i18n/en';
import type { Listing } from './model';
import type { Properties } from './vault-types';

const NOW = new Date(2026, 11, 12, 9);
const STATUSES = ['Found', 'Applied', 'Interview'];

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

/** A folder in memory, whose host tells of every change, the plugin's own included. */
function folderInMemory(first: Record<string, Properties>) {
  const notes = new Map(Object.entries(first));
  const listeners = new Set<() => void>();
  const sent: Request[] = [];
  const write = (title: string, set: Properties) => {
    notes.set(title, { ...notes.get(title), ...set });
    for (const listener of listeners) listener();
  };
  const listing = (): Listing => ({
    statuses: STATUSES,
    notes: [...notes].map(([title, properties]) => ({
      path: `Jobs/${title}.md`,
      title,
      properties,
      modified: NOW.getTime(),
    })),
  });
  const setStatus = ({ path, set, expect: expected }: Request): Answer => {
    const title = String(path).slice('Jobs/'.length, -'.md'.length);
    const properties = notes.get(title);
    if (properties?.status !== (expected as Properties).status) return { status: 409, body: { properties } };
    write(title, set as Properties);
    return { status: 200, body: null };
  };
  const answerTo = (request: Request): Answer => {
    if (request.type === 'listNotes') return { status: 200, body: listing() };
    return request.type === 'setProperties' ? setStatus(request) : { status: 200, body: null };
  };
  const kasten = {
    init: { locale: 'en', settings: { folder: 'Jobs', tabLabel: 'Jobs' } },
    request: async (request: Request) => {
      sent.push(request);
      return answerTo(request);
    },
    onFolderChange: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  } as unknown as Kasten;
  return { kasten, sent, listeners, notes, write };
}

/** As Kasten's Obsidian plugin mounts it: in a shadow root, in a window that is not the one the code runs in. */
async function mount(notes: Record<string, Properties>) {
  const page = document.body.appendChild(document.createElement('iframe')).contentDocument!;
  const shadow = page.body.appendChild(page.createElement('div')).attachShadow({ mode: 'open' });
  const container = shadow.appendChild(page.createElement('div'));
  const folder = folderInMemory(notes);
  const first = await readFolder(folder.kasten);
  let unmount!: () => void;
  await act(async () => {
    ({ unmount } = render(<App kasten={folder.kasten} first={first} now={() => NOW} />, {
      container,
      baseElement: container,
    }));
  });
  const inside = within(container);
  const statusOf = (title: string) =>
    inside.getByRole<HTMLSelectElement>('combobox', { name: en.pinned.statusOf(title) });
  const write = (title: string, set: Properties) => act(async () => folder.write(title, set));
  return { ...folder, write, inside, statusOf, unmount, user: userEvent.setup({ document: page }) };
}

it('shows the folder, unfolds a task and opens its note', async () => {
  const { inside, user, sent } = await mount({ Acme: { status: 'Found', city: 'Lyon' } });
  const fold = inside.getByRole('button', { name: en.pinned.details('Acme') });
  await user.click(fold);
  expect(fold.getAttribute('aria-expanded')).toBe('true');
  await user.click(inside.getByRole('link', { name: 'Acme' }));
  expect(sent.at(-1)).toEqual({ type: 'openNote', path: 'Jobs/Acme.md' });
});

it('shows a change its host tells of, the filter and the open task kept', async () => {
  const { inside, user, write, statusOf } = await mount({ Acme: { status: 'Found', city: 'Lyon' } });
  await user.click(inside.getByRole('button', { name: en.pinned.details('Acme') }));
  await user.selectOptions(inside.getByRole('combobox', { name: en.pinned.statusFilter }), 'Found');
  await write('Bolt', { status: 'Found' });
  expect(statusOf('Bolt').value).toBe('Found');
  expect(inside.getByRole('button', { name: en.pinned.details('Acme') }).getAttribute('aria-expanded')).toBe('true');
  expect(inside.getByRole('combobox', { name: en.pinned.statusFilter })).toHaveProperty('value', 'Found');
});

it('changes a status without looping on its own write', async () => {
  const { notes, statusOf, user, sent } = await mount({ Acme: { status: 'Found' } });
  const before = sent.length;
  await user.selectOptions(statusOf('Acme'), 'Applied');
  expect(notes.get('Acme')).toEqual({ status: 'Applied' });
  expect(statusOf('Acme').value).toBe('Applied');
  // One reading for the change told of, one that the plugin always makes after a write.
  expect(sent.slice(before).map(({ type }) => type)).toEqual(['setProperties', 'listNotes', 'listNotes']);
});

it('keeps saying a change was refused when the host tells of the change that refused it', async () => {
  const { notes, listeners, inside, statusOf, user } = await mount({ Acme: { status: 'Found' } });
  // Written, but not told of yet.
  notes.set('Acme', { status: 'Interview' });
  await user.selectOptions(statusOf('Acme'), 'Applied');
  const refused = en.pinned.conflict('Interview');
  expect(inside.getByRole('alert').textContent).toBe(refused);
  await act(async () => listeners.forEach((listener) => listener()));
  expect(statusOf('Acme').value).toBe('Interview');
  expect(inside.getByRole('alert').textContent).toBe(refused);
});

it('shows what changed between the first reading and the mount, and stops listening once unmounted', async () => {
  const { kasten, write, listeners } = folderInMemory({ Acme: { status: 'Found' } });
  const first = await readFolder(kasten);
  write('Acme', { status: 'Applied' });
  const { unmount, findByRole } = render(<App kasten={kasten} first={first} now={() => NOW} />);
  const select = await findByRole('combobox', { name: en.pinned.statusOf('Acme') });
  await act(async () => {});
  expect(select).toHaveProperty('value', 'Applied');
  unmount();
  expect(listeners.size).toBe(0);
});
