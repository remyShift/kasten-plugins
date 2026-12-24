// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { fakeKasten } from './fake-kasten';
import { App } from './host';
import { en } from './i18n/en';

const HEAD = `| Time | Mon | Tue | Wed | Thu | Fri | Sat | Sun |
| --- | --- | --- | --- | --- | --- | --- | --- |
`;
const RUN = '| 18:30-19:30 | Run |  |  |  |  |  |  |\n';
const WEEK = `${HEAD}${RUN}`;
const WORK = '| 09:00-12:00 |  | Work |  |  |  |  |  |\n';
/** A Tuesday. */
const NOW = new Date(2026, 11, 15, 14, 40);
const HOUR = 60;
const COLUMN = 100;

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

/** The document of a second window, with classes of its own: nothing in it is an instance of the first one's. */
function secondWindow(): Document {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const page = frame.contentDocument!;
  const { prototype } = (frame.contentWindow as unknown as typeof globalThis).Element;
  // jsdom lays nothing out and scrolls nothing.
  Object.assign(prototype, { scrollIntoView: vi.fn(), scrollTo: vi.fn(), setPointerCapture: vi.fn() });
  return page;
}

/** As Kasten's Obsidian plugin mounts it: in a shadow root, in a window that is not the one the code runs in. */
async function mount() {
  const page = secondWindow();
  const shadow = page.body.appendChild(page.createElement('div')).attachShadow({ mode: 'open' });
  const container = shadow.appendChild(page.createElement('div'));
  const fake = fakeKasten(WEEK);
  let unmount!: () => void;
  await act(async () => {
    ({ unmount } = render(<App kasten={fake.telling} now={() => NOW} />, { container, baseElement: container }));
  });
  const inside = within(container);
  const slot = (text: string) => inside.getByRole('button', { name: new RegExp(`^${text}, `) });
  const field = (label: string) => inside.getByLabelText<HTMLInputElement>(label);
  // Not user-event, which does not follow what is typed in a shadow root.
  const type = (text: string) => fireEvent.change(field(en.form.text), { target: { value: text } });
  const reads = () => fake.sent.filter(({ type }) => type === 'readNote').length;
  const edit = (text: string) => act(async () => fake.edit(text));
  return {
    ...fake,
    edit,
    page,
    shadow,
    container,
    inside,
    slot,
    field,
    type,
    reads,
    unmount,
    user: userEvent.setup({ document: page }),
  };
}

/** On a grid of 7 columns of 100px, one pixel a minute. */
const at = (column: number, hours: number) => ({
  clientX: column * COLUMN + COLUMN / 2,
  clientY: hours * HOUR,
  pointerId: 1,
  button: 0,
  isPrimary: true,
  buttons: 1,
});

it('edits a slot from the keyboard, the focus back on it afterwards', async () => {
  const { slot, field, type, inside, shadow, user, disk } = await mount();
  slot('Run').focus();
  await user.click(slot('Run'));
  expect(shadow.activeElement).toBe(field(en.form.text));
  await user.keyboard('{Escape}');
  expect(inside.queryByRole('dialog')).toBeNull();
  expect(shadow.activeElement).toBe(slot('Run'));
  await user.click(slot('Run'));
  type('Run far');
  await user.keyboard('{Enter}');
  expect(disk()).toBe(WEEK.replace('Run', 'Run far'));
});

it('gives up a drag on Escape pressed in its own window', async () => {
  const { slot, inside, container, page, disk } = await mount();
  const grid = inside.getByTestId('days');
  grid.getBoundingClientRect = () => new DOMRect(0, 0, 7 * COLUMN, 24 * HOUR);
  const drag = () => {
    fireEvent.pointerDown(slot('Run'), at(0, 19));
    fireEvent.pointerMove(grid, at(3, 17));
  };
  drag();
  expect(container.querySelector('[data-lifted]')).toBeTruthy();
  fireEvent.keyDown(page.defaultView!, { key: 'Escape' });
  expect(container.querySelector('[data-lifted]')).toBeNull();
  drag();
  await act(async () => void fireEvent.pointerUp(grid, at(3, 17)));
  expect(disk()).toContain('| 16:30-17:30 |  |  |  | Run |');
});

it('reads the note again when the document it is in shows again, after a move to another window too', async () => {
  const { page, shadow, container, reads } = await mount();
  const showAgain = (shown: Document) => act(async () => void fireEvent(shown, new Event('visibilitychange')));
  expect(reads()).toBe(1);
  await showAgain(document);
  expect(reads()).toBe(1);
  await showAgain(page);
  expect(reads()).toBe(2);
  document.body.append(shadow.host);
  expect(container.ownerDocument).toBe(document);
  // The page finds its new document at its next render.
  await showAgain(page);
  const before = reads();
  await showAgain(document);
  expect(reads()).toBe(before + 1);
});

it('shows a change its host tells of, and stops listening once unmounted', async () => {
  const { slot, edit, listeners, unmount } = await mount();
  await edit(WEEK + WORK);
  expect(slot('Work')).toBeTruthy();
  unmount();
  expect(listeners.size).toBe(0);
});

it('keeps the focus on a slot when lines are added above it, on its own day too', async () => {
  const { slot, shadow, edit } = await mount();
  slot('Run').focus();
  await edit(HEAD + WORK + '| 14:00-15:00 | Read |  |  |  |  |  |  |\n' + RUN);
  expect(slot('Read')).toBeTruthy();
  expect(shadow.activeElement).toBe(slot('Run'));
});

it('leaves what is being typed as it is, and reads the change once the form closes', async () => {
  const { slot, field, type, inside, user, edit, reads } = await mount();
  await user.click(slot('Run'));
  type('Run far');
  const before = reads();
  await edit(WEEK + WORK);
  expect(field(en.form.text).value).toBe('Run far');
  expect(inside.queryByRole('button', { name: /^Work, / })).toBeNull();
  expect(reads()).toBe(before);
  await user.keyboard('{Escape}');
  expect(slot('Work')).toBeTruthy();
  expect(reads()).toBe(before + 1);
});

it('leaves a drag under way as it is, and reads the change once it ends', async () => {
  const { slot, inside, container, edit } = await mount();
  const grid = inside.getByTestId('days');
  grid.getBoundingClientRect = () => new DOMRect(0, 0, 7 * COLUMN, 24 * HOUR);
  fireEvent.pointerDown(slot('Run'), at(0, 19));
  fireEvent.pointerMove(grid, at(3, 17));
  await edit(WEEK + WORK);
  expect(container.querySelector('[data-lifted]')).toBeTruthy();
  expect(inside.queryByRole('button', { name: /^Work, / })).toBeNull();
  await act(async () => void fireEvent.pointerCancel(grid, at(3, 17)));
  expect(slot('Work')).toBeTruthy();
});

it('reads its own write once, and writes nothing in answer', async () => {
  const { slot, inside, user, sent, reads } = await mount();
  const before = reads();
  await user.click(slot('Run'));
  await user.click(inside.getByRole('button', { name: en.form.remove }));
  expect(sent.filter(({ type }) => type === 'setBody')).toHaveLength(1);
  expect(reads()).toBe(before + 1);
  expect(inside.getByRole<HTMLButtonElement>('button', { name: en.undo }).disabled).toBe(false);
});
