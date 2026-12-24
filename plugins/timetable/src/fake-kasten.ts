import type { Answer, Init, Kasten, Request } from './kasten';

const FOLDER = 'Planning';
const OK = 200;
const NOT_FOUND = 404;
const CONFLICT = 409;
const UNAVAILABLE = 503;
/** The one link of these tests that leads to no note. */
const DEAD_LINK = 'Nowhere';

/** The plugin's note on Kasten's side, answering as API v2 does. */
class NoteOnDisk {
  isReachable = true;
  readonly listeners = new Set<() => void>();
  private edits = 0;

  constructor(public body: string | null) {}

  write(text: string): void {
    this.body = text;
    this.edits += 1;
    for (const listener of this.listeners) listener();
  }

  answerTo(request: Request): Answer {
    if (!this.isReachable) return { status: UNAVAILABLE, body: null };
    if (request.type === 'openNote') return { status: OK, body: null };
    if (request.type === 'openWikilink') return { status: request.target === DEAD_LINK ? NOT_FOUND : OK, body: null };
    if (request.type === 'createNote') return this.create(request);
    if (this.body === null) return { status: NOT_FOUND, body: null };
    if (request.type === 'readNote') return { status: OK, body: { properties: {}, ...this.current() } };
    if (request.version !== this.version()) return { status: CONFLICT, body: this.current() };
    this.write(String(request.text));
    return { status: OK, body: { version: this.version() } };
  }

  private create({ name, text }: Request): Answer {
    if (this.body !== null) return { status: CONFLICT, body: null };
    this.write(String(text));
    return { status: OK, body: { path: `${FOLDER}/${String(name)}.md`, version: this.version() } };
  }

  private version = () => `v${this.edits}`;
  private current = () => ({ body: this.body, version: this.version() });
}

/** Kasten's side of the port, over a note that holds `first`, or none: what the plugin's tests stand on. */
export function fakeKasten(first: string | null, settings: Record<string, string> = {}) {
  const note = new NoteOnDisk(first);
  const sent: Request[] = [];
  let gate = Promise.resolve();
  const request = async (asked: Request) => {
    sent.push(asked);
    const answer = note.answerTo(asked);
    await gate;
    return answer;
  };
  const init = { locale: 'en', settings: { folder: FOLDER, tabLabel: 'My week', ...settings } } as unknown as Init;
  const onFolderChange = (listener: () => void) => {
    note.listeners.add(listener);
    return () => void note.listeners.delete(listener);
  };
  return {
    kasten: { init, request } as Kasten,
    /** The same, from a host that tells of every change of the note, the plugin's own included. */
    telling: { init, request, onFolderChange } as Kasten,
    listeners: note.listeners,
    sent,
    disk: () => note.body,
    edit: (text: string) => note.write(text),
    stop: () => (note.isReachable = false),
    restart: () => (note.isReachable = true),
    /** Holds every answer back until the function it gives is called. */
    pause: () => {
      let open = () => {};
      gate = new Promise((resolve) => (open = resolve));
      return open;
    },
  };
}
