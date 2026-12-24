// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fakeKasten } from './fake-kasten';
import { en } from './i18n/en';

const HEAD = `| Time | Mon | Tue | Wed | Thu | Fri | Sat | Sun |
| --- | --- | --- | --- | --- | --- | --- | --- |
`;
const WORK = '| 09:00-12:00 | Work | Work |  |  |  |  |  |\n';
const RUN = '| 18:30-19:30 | [[Plan\\|Run]] |  |  |  |  |  |  |\n';
const WEEK = `My week.\n\n${HEAD}${WORK}${RUN}`;
/** A Tuesday. */
const NOW = new Date(2026, 11, 15, 14, 40);

beforeEach(() => {
  // jsdom lays nothing out and scrolls nothing.
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  Element.prototype.setPointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function open(body: string | null, settings: Record<string, string> = {}) {
  const fake = fakeKasten(body, settings);
  const user = userEvent.setup();
  await act(async () => void render(<App kasten={fake.kasten} now={() => NOW} />));
  const slot = (text: string, day: string) => screen.getByRole('button', { name: new RegExp(`^${text}, ${day} `) });
  const form = () => within(screen.getByRole('dialog'));
  return { ...fake, user, slot, form };
}

describe('the states of the note', () => {
  it('offers to create the note when there is none, named by the setting, and shows the empty week', async () => {
    const { user, sent, disk } = await open(null, { note: 'Typical week' });
    expect(screen.getByText(en.missing.text('Planning/Typical week.md'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: en.missing.create }));
    expect(sent).toContainEqual({ type: 'createNote', name: 'Typical week', text: disk() });
    expect(disk()).toBe(HEAD);
    expect(screen.getByRole('button', { name: en.add })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Monday' })).toBeTruthy();
  });

  it('leaves a note without a timetable alone, says what it expects and opens it', async () => {
    const { user, sent, disk } = await open('Just text.\n');
    await user.click(screen.getByRole('button', { name: en.noTable.open }));
    expect(sent.at(-1)).toEqual({ type: 'openNote', path: 'Planning/Timetable.md' });
    expect(disk()).toBe('Just text.\n');
    expect(screen.queryByRole('button', { name: en.add })).toBeNull();
  });

  it('shows the rows it cannot read, and the others in the grid', async () => {
    const { slot } = await open(`${WEEK}| morning | Walk |  |  |  |  |  |  |\n`);
    expect(screen.getByText(en.unread.count(1))).toBeTruthy();
    expect(screen.getByText(/^\| morning \| Walk/)).toBeTruthy();
    expect(slot('Work', 'Monday')).toBeTruthy();
  });

  it('says Kasten does not answer when there is nothing to show', async () => {
    const fake = fakeKasten(WEEK);
    fake.stop();
    await act(async () => void render(<App kasten={fake.kasten} now={() => NOW} />));
    expect(screen.getByText(en.unreachable)).toBeTruthy();
  });
});

describe('the week', () => {
  it('marks today', async () => {
    await open(WEEK);
    expect(screen.getByRole('heading', { name: 'Tuesday' }).getAttribute('aria-current')).toBe('date');
    expect(screen.getByRole('heading', { name: 'Monday' }).getAttribute('aria-current')).toBeNull();
  });

  it('opens the note a slot links to, and says when the link leads nowhere', async () => {
    const { user, sent } = await open(`${WEEK}| 20:00-21:00 | [[Nowhere]] |  |  |  |  |  |  |\n`);
    await user.click(screen.getByRole('button', { name: en.openLink('Run') }));
    expect(sent.at(-1)).toEqual({ type: 'openWikilink', path: 'Planning/Timetable.md', target: 'Plan' });
    await user.click(screen.getByRole('button', { name: en.openLink('Nowhere') }));
    expect(screen.getByRole('alert').textContent).toBe(en.linkMissing('Nowhere'));
  });

  it('shows a change made in Obsidian within a minute', async () => {
    vi.useFakeTimers();
    const fake = fakeKasten(WEEK);
    await act(async () => void render(<App kasten={fake.kasten} now={() => NOW} />));
    fake.edit(WEEK.replace('Work |  |', 'Rest |  |'));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.getByRole('button', { name: /^Rest, Tuesday/ })).toBeTruthy();
  });
});

describe('the form', () => {
  it('changes everything about a slot, from the keyboard alone', async () => {
    const { user, slot, form, disk } = await open(WEEK);
    slot('Work', 'Tuesday').focus();
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(form().getByLabelText(en.form.text));
    expect(slot('Work', 'Tuesday').getAttribute('aria-expanded')).toBe('true');
    expect(slot('Work', 'Monday').getAttribute('aria-expanded')).toBe('false');
    await user.keyboard('{Control>}a{/Control}Deep work');
    await user.selectOptions(form().getByLabelText(en.form.day), 'Wednesday');
    await user.clear(form().getByLabelText(en.form.start));
    await user.type(form().getByLabelText(en.form.start), '14h');
    await user.clear(form().getByLabelText(en.form.end));
    await user.type(form().getByLabelText(en.form.end), '15:30{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(disk()).toBe(
      `My week.\n\n${HEAD}| 09:00-12:00 | Work |  |  |  |  |  |  |\n| 14:00-15:30 |  |  | Deep work |  |  |  |  |\n${RUN}`,
    );
  });

  it('stays closed once Enter has saved a slot that keeps its place, the focus back on it', async () => {
    const { user, slot, disk } = await open(WEEK);
    await user.click(slot('Run', 'Monday'));
    await user.keyboard('Swim{Enter}');
    expect(disk()).toBe(WEEK.replace('[[Plan\\|Run]]', 'Swim'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(slot('Swim', 'Monday'));
  });

  it('adds a slot from the button, today', async () => {
    const { user, form, disk } = await open(WEEK);
    await user.click(screen.getByRole('button', { name: en.add }));
    expect((form().getByLabelText(en.form.day) as HTMLSelectElement).selectedOptions[0]?.text).toBe('Tuesday');
    await user.type(form().getByLabelText(en.form.text), 'Korean');
    await user.type(form().getByLabelText(en.form.start), '20:00');
    await user.type(form().getByLabelText(en.form.end), '21:00');
    await user.click(form().getByRole('button', { name: en.form.save }));
    expect(disk()).toBe(`${WEEK}| 20:00-21:00 |  | Korean |  |  |  |  |  |\n`);
  });

  it('removes a slot', async () => {
    const { user, slot, form, disk } = await open(WEEK);
    await user.click(slot('Run', 'Monday'));
    await user.click(form().getByRole('button', { name: en.form.remove }));
    expect(disk()).toBe(WEEK.replace(RUN, ''));
  });

  it.each([
    ['no text', { text: ' ', end: '12:00', problem: en.form.noText }],
    ['an end before its start', { text: 'Work', end: '08:00', problem: en.form.badTimes }],
    ['hours that do not read', { text: 'Work', end: 'noon', problem: en.form.badTimes }],
    ['a place already taken', { text: 'Work', end: '19:00', problem: en.form.taken('Run', '18:30-19:30') }],
  ])('stays open and writes nothing with %s', async (_, { text, end, problem }) => {
    const { user, slot, form, disk } = await open(WEEK);
    await user.click(slot('Work', 'Monday'));
    await user.clear(form().getByLabelText(en.form.text));
    await user.type(form().getByLabelText(en.form.text), text);
    await user.clear(form().getByLabelText(en.form.end));
    await user.type(form().getByLabelText(en.form.end), end);
    await user.click(form().getByRole('button', { name: en.form.save }));
    expect(form().getByRole('alert').textContent).toBe(problem);
    expect(disk()).toBe(WEEK);
  });

  it('closes on Escape without writing, the focus back on its slot', async () => {
    const { user, slot, disk } = await open(WEEK);
    await user.click(slot('Run', 'Monday'));
    await user.keyboard('Swim{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(slot('Run', 'Monday'));
    expect(disk()).toBe(WEEK);
  });

  it('keeps what was typed when another slot or the add button is clicked', async () => {
    const { user, slot, form } = await open(WEEK);
    await user.click(slot('Run', 'Monday'));
    await user.keyboard('Swim');
    await user.click(slot('Work', 'Monday'));
    await user.click(screen.getByRole('button', { name: en.add }));
    expect((form().getByLabelText(en.form.text) as HTMLInputElement).value).toBe('Swim');
  });

  it('keeps what Obsidian wrote meanwhile, and says the change was not kept', async () => {
    const { user, slot, form, edit, disk } = await open(WEEK);
    await user.click(slot('Run', 'Monday'));
    edit(WEEK.replace('My week.', 'My new week.'));
    await user.click(form().getByRole('button', { name: en.form.remove }));
    expect(screen.getByRole('alert').textContent).toBe(en.notices['changed-elsewhere']);
    expect(disk()).toBe(WEEK.replace('My week.', 'My new week.'));
    expect(slot('Run', 'Monday')).toBeTruthy();
  });
});

describe('undo', () => {
  it('puts back the last change, once', async () => {
    const { user, slot, form, disk } = await open(WEEK);
    const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: en.undo });
    expect(undo().disabled).toBe(true);
    await user.click(slot('Run', 'Monday'));
    await user.click(form().getByRole('button', { name: en.form.remove }));
    await user.click(undo());
    expect(disk()).toBe(WEEK);
    expect(undo().disabled).toBe(true);
  });
});

describe('the pointer', () => {
  const HOUR = 60;
  const COLUMN = 100;
  /** The grid as 7 columns of 100px, one pixel a minute: where a day and a time stand on it. */
  const at = (column: number, hours: number) => ({
    clientX: column * COLUMN + COLUMN / 2,
    clientY: hours * HOUR,
    pointerId: 1,
    button: 0,
    isPrimary: true,
    buttons: 1,
  });

  async function openGrid(body: string) {
    const opened = await open(body);
    const grid = screen.getByTestId('days');
    grid.getBoundingClientRect = () => new DOMRect(0, 0, 7 * COLUMN, 24 * HOUR);
    const drag = async (from: Element, path: ReturnType<typeof at>[]) => {
      fireEvent.pointerDown(from, path[0]);
      for (const point of path.slice(1)) fireEvent.pointerMove(grid, point);
      await act(async () => void fireEvent.pointerUp(grid, path.at(-1)));
    };
    return { ...opened, grid, drag };
  }

  it('moves a slot to another day and time', async () => {
    const { slot, drag, disk } = await openGrid(WEEK);
    await drag(slot('Run', 'Monday'), [at(0, 19), at(3, 17)]);
    await waitFor(() => expect(disk()).toBe(WEEK.replace(RUN, '| 16:30-17:30 |  |  |  | [[Plan\\|Run]] |  |  |  |\n')));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('puts a slot back when the place is taken', async () => {
    const { slot, grid, drag, disk } = await openGrid(WEEK);
    const lifted = () => grid.querySelector('[data-lifted]')?.getAttribute('data-lifted');
    fireEvent.pointerDown(slot('Run', 'Monday'), at(0, 19));
    fireEvent.pointerMove(grid, at(1, 11));
    expect(lifted()).toBe('refused');
    fireEvent.pointerMove(grid, at(1, 15));
    expect(lifted()).toBe('free');
    fireEvent.keyDown(window, { key: 'Escape' });
    await drag(slot('Run', 'Monday'), [at(0, 19), at(1, 11)]);
    expect(disk()).toBe(WEEK);
  });

  it('changes the end of a slot by its bottom edge', async () => {
    const { slot, drag, disk } = await openGrid(WEEK);
    const edge = slot('Work', 'Tuesday').closest('[data-slot]')!.querySelector('[data-resize]')!;
    await drag(edge, [at(1, 12), at(1, 13)]);
    await waitFor(() => expect(disk()).toContain('| 09:00-13:00 |  | Work |'));
  });

  it('offers the hour clicked, or the range drawn, in the form', async () => {
    const { grid, drag, form, user } = await openGrid(WEEK);
    const times = () =>
      [en.form.start, en.form.end].map((label) => (form().getByLabelText(label) as HTMLInputElement).value);
    await drag(grid, [at(0, 17.75)]);
    expect(times()).toEqual(['17:45', '18:30']);
    await user.keyboard('{Escape}');
    await drag(grid, [at(4, 10), at(4, 11.4)]);
    expect(times()).toEqual(['10:00', '11:30']);
  });

  it('drags nothing once the button was released out of its sight', async () => {
    const { slot, grid, disk } = await openGrid(WEEK);
    fireEvent.pointerDown(slot('Run', 'Monday'), at(0, 19));
    fireEvent.pointerMove(grid, { ...at(3, 17), buttons: 0 });
    expect(grid.querySelector('[data-lifted]')).toBeNull();
    await act(async () => void fireEvent.pointerUp(grid, at(3, 17)));
    expect(disk()).toBe(WEEK);
  });

  it('writes nothing when the note turns out changed in the middle of a drag', async () => {
    const { slot, grid, drag, edit, pause, disk } = await openGrid(WEEK);
    const shorter = `${HEAD}${RUN}`;
    edit(shorter);
    const answer = pause();
    await drag(slot('Work', 'Monday'), [at(0, 10), at(2, 10)]);
    fireEvent.pointerDown(slot('Run', 'Monday'), at(0, 19));
    fireEvent.pointerMove(grid, at(3, 17));
    await act(async () => answer());
    await act(async () => void fireEvent.pointerUp(grid, at(3, 17)));
    expect(disk()).toBe(shorter);
    expect(screen.getByRole('alert').textContent).toBe(en.notices['changed-elsewhere']);
  });

  it('gives up a drag on Escape', async () => {
    const { slot, grid, disk } = await openGrid(WEEK);
    fireEvent.pointerDown(slot('Run', 'Monday'), at(0, 19));
    fireEvent.pointerMove(grid, at(3, 17));
    fireEvent.keyDown(window, { key: 'Escape' });
    await act(async () => void fireEvent.pointerUp(grid, at(3, 17)));
    expect(disk()).toBe(WEEK);
  });
});
