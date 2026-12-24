import { describe, expect, it } from 'vitest';
import { fakeKasten } from './fake-kasten';
import { TimetableSession } from './session';

const PATH = 'Planning/Week.md';

async function opened(first: string | null) {
  const fake = fakeKasten(first);
  const session = new TimetableSession(fake.kasten, 'Week');
  await session.refresh();
  return { ...fake, session };
}

describe('opening the note', () => {
  it('reads it from the folder of the plugin', async () => {
    const { session, sent } = await opened('one');
    expect(sent).toEqual([{ type: 'readNote', path: PATH }]);
    expect(session.current()).toEqual({ state: 'read', body: 'one', notice: null, canUndo: false });
  });

  it('says it is missing, then creates it and reads it', async () => {
    const { session, disk } = await opened(null);
    expect(session.current().state).toBe('missing');
    await session.create('table');
    expect(disk()).toBe('table');
    expect(session.current()).toMatchObject({ state: 'read', body: 'table', notice: null });
  });

  it('never writes over a note that took the name meanwhile', async () => {
    const { session, edit, disk } = await opened(null);
    edit('mine');
    await session.create('table');
    expect(disk()).toBe('mine');
    expect(session.current().notice).toBe('name-taken');
  });

  it('says Kasten does not answer when there is nothing to show, and recovers', async () => {
    const fake = fakeKasten('one');
    fake.stop();
    const session = new TimetableSession(fake.kasten, 'Week');
    await session.refresh();
    expect(session.current().state).toBe('unreachable');
    fake.restart();
    await session.refresh();
    expect(session.current()).toMatchObject({ state: 'read', body: 'one' });
  });
});

describe('changing it', () => {
  it('shows the change before it is saved', async () => {
    const { session, pause, disk } = await opened('one');
    const open = pause();
    const saved = session.change('one', 'two');
    expect(session.current()).toMatchObject({ body: 'two', canUndo: true });
    open();
    await saved;
    expect(disk()).toBe('two');
  });

  it('saves changes made during a save after it, against the version it returned', async () => {
    const { session, pause, sent, disk } = await opened('one');
    const open = pause();
    const saved = session.change('one', 'two');
    void session.change('two', 'three');
    void session.change('three', 'four');
    open();
    await saved;
    expect(disk()).toBe('four');
    expect(sent.slice(1).map(({ text, version }) => [text, version])).toEqual([
      ['two', 'v0'],
      ['four', 'v1'],
    ]);
  });

  it('keeps what Obsidian wrote meanwhile, and says the change was not kept', async () => {
    const { session, edit, disk } = await opened('one');
    edit('from Obsidian');
    await session.change('one', 'two');
    expect(disk()).toBe('from Obsidian');
    expect(session.current()).toEqual({
      state: 'read',
      body: 'from Obsidian',
      notice: 'changed-elsewhere',
      canUndo: false,
    });
  });

  it('refuses a change computed from a body no longer shown', async () => {
    const { session, disk } = await opened('one');
    await session.change('older', 'two');
    expect(disk()).toBe('one');
    expect(session.current()).toMatchObject({ body: 'one', notice: 'changed-elsewhere' });
  });

  it('puts the change back when Kasten does not answer', async () => {
    const { session, stop } = await opened('one');
    stop();
    await session.change('one', 'two');
    expect(session.current()).toEqual({ state: 'read', body: 'one', notice: 'not-saved', canUndo: false });
  });
});

it('keeps saying a change was not kept through the next reading, until the next change', async () => {
  const { session, edit } = await opened('one');
  edit('from Obsidian');
  await session.change('one', 'two');
  await session.refresh();
  expect(session.current().notice).toBe('changed-elsewhere');
  await session.change('from Obsidian', 'three');
  expect(session.current().notice).toBeNull();
});

it('puts the change back when the refusal does not say what the note holds now', async () => {
  const { session, kasten } = await opened('one');
  kasten.request = async () => ({ status: 409, body: { error: 'changed twice' } }) as never;
  await session.change('one', 'two');
  expect(session.current()).toMatchObject({ body: 'one', notice: 'not-saved' });
});

describe('undo', () => {
  it('puts back the body as it was before the last change, once', async () => {
    const { session, disk } = await opened('one');
    await session.change('one', 'two');
    await session.change('two', 'three');
    await session.undo();
    expect(disk()).toBe('two');
    expect(session.current().canUndo).toBe(false);
    await session.undo();
    expect(disk()).toBe('two');
  });

  it('is gone once the note changed elsewhere, and stays through a reading that changes nothing', async () => {
    const { session, edit } = await opened('one');
    await session.change('one', 'two');
    await session.refresh();
    expect(session.current().canUndo).toBe(true);
    edit('from Obsidian');
    await session.refresh();
    expect(session.current()).toMatchObject({ body: 'from Obsidian', canUndo: false });
  });
});

describe('reading it again', () => {
  it('waits while the user holds a form or a drag', async () => {
    const { session, edit } = await opened('one');
    edit('from Obsidian');
    const release = session.hold();
    await session.refresh();
    expect(session.current().body).toBe('one');
    release();
    release();
    await session.refresh();
    expect(session.current().body).toBe('from Obsidian');
  });

  it('drops an answer older than a change made while it was on its way', async () => {
    const { session, pause } = await opened('one');
    const open = pause();
    const reading = session.refresh();
    const saved = session.change('one', 'two');
    open();
    await Promise.all([reading, saved]);
    expect(session.current().body).toBe('two');
  });

  it('keeps the last reading on screen when Kasten stops answering, until it answers again', async () => {
    const { session, stop, restart } = await opened('one');
    stop();
    await session.refresh();
    expect(session.current()).toMatchObject({ state: 'read', body: 'one', notice: 'unreachable' });
    restart();
    await session.refresh();
    expect(session.current().notice).toBeNull();
  });

  it('tells its listeners, until they leave', async () => {
    const { session, edit } = await opened('one');
    let calls = 0;
    const leave = session.subscribe(() => (calls += 1));
    edit('two');
    await session.refresh();
    leave();
    edit('three');
    await session.refresh();
    expect(calls).toBe(1);
  });
});

describe('a host that tells the folder changed', () => {
  const answered = () => new Promise((resolve) => setTimeout(resolve));

  it('reads again when a change comes during a reading, whose answer is older', async () => {
    const { session, edit, pause } = await opened('one');
    const open = pause();
    edit('two');
    session.folderChanged();
    edit('three');
    session.folderChanged();
    open();
    await answered();
    expect(session.current().body).toBe('three');
  });

  it('reads again once a form closes, when its opening made the last answer unusable', async () => {
    const { session, edit, pause } = await opened('one');
    const open = pause();
    edit('two');
    session.folderChanged();
    const release = session.hold();
    open();
    await answered();
    expect(session.current().body).toBe('one');
    release();
    await answered();
    expect(session.current().body).toBe('two');
  });

  it('saves what the form held before it reads', async () => {
    const { session, sent } = await opened('one');
    const release = session.hold();
    session.folderChanged();
    release();
    await session.change('one', 'two');
    await answered();
    expect(sent.slice(1).map(({ type }) => type)).toEqual(['setBody', 'readNote']);
    expect(session.current()).toEqual({ state: 'read', body: 'two', notice: null, canUndo: true });
  });
});
