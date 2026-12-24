import type { Answer, Kasten } from './kasten';

/**
 * The note as the tab holds it: what is shown, what Kasten last saved, and the one save under way.
 * A change shows at once and is saved against the body's version; nothing is ever merged (ADR 0007).
 */

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

/** `loading` until the first answer; `unreachable` when there was none to show. */
export type NoteState = 'loading' | 'missing' | 'unreachable' | 'read';

/**
 * `changed-elsewhere`: the note changed on disk, so a change was not kept. `not-saved`: Kasten refused
 * or did not answer, so it was put back. `unreachable`: the last reading failed, an older one shows.
 * `name-taken`: a note by that name exists and Kasten does not list it.
 */
export type Notice = 'changed-elsewhere' | 'not-saved' | 'unreachable' | 'name-taken';

export interface Snapshot {
  state: NoteState;
  /** The body shown, changes still being saved included; empty unless `read`. */
  body: string;
  notice: Notice | null;
  canUndo: boolean;
}

interface SavedBody {
  body: string;
  version: string;
}

export class TimetableSession {
  readonly path: string;
  private snapshot: Snapshot = { state: 'loading', body: '', notice: null, canUndo: false };
  private saved: SavedBody | null = null;
  private previous: string | null = null;
  private isSaving = false;
  private holds = 0;
  /** The folder changed since the last reading that was kept. */
  private isStale = false;
  private isCatchingUp = false;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly kasten: Kasten,
    private readonly noteName: string,
  ) {
    this.path = `${kasten.init.settings.folder ?? ''}/${noteName}.md`;
  }

  /** Arrow functions, as React's `useSyncExternalStore` calls them on their own. */
  readonly current = () => this.snapshot;

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** While a form is open or a drag under way, no reading moves the slots under the user's hand. */
  hold(): () => void {
    this.holds += 1;
    let isHeld = true;
    return () => {
      if (!isHeld) return;
      isHeld = false;
      this.holds -= 1;
      // Not at once: a form closed or a slot dropped is saved right after, and the reading waits for that too.
      queueMicrotask(() => void this.catchUp());
    };
  }

  /** For a host that tells: read now, or as soon as the user's hand and the save under way let go of the note. */
  readonly folderChanged = () => {
    this.isStale = true;
    void this.catchUp();
  };

  /** One reading at a time, again when a change comes during one: its answer may be older than the change. */
  private async catchUp(): Promise<void> {
    if (this.isCatchingUp) return;
    this.isCatchingUp = true;
    while (this.isStale && !this.isBusy()) {
      this.isStale = false;
      const isKept = await this.read();
      if (!isKept) this.isStale = true;
    }
    this.isCatchingUp = false;
  }

  async refresh(): Promise<void> {
    if (!this.isBusy()) await this.read();
  }

  /** Whether the answer was kept. */
  private async read(): Promise<boolean> {
    const before = this.saved;
    const answer = await this.kasten.request<SavedBody>({ type: 'readNote', path: this.path });
    // A change or a save made while the answer was on its way is newer than it.
    if (this.isBusy() || this.saved !== before) return false;
    if (answer.status === HTTP_OK) this.adopt(answer.body, this.lostChange());
    else if (answer.status === HTTP_NOT_FOUND) this.forget();
    else this.show(this.saved ? { notice: 'unreachable' } : { state: 'unreachable' });
    return true;
  }

  async create(text: string): Promise<void> {
    const answer = await this.kasten.request({ type: 'createNote', name: this.noteName, text });
    if (answer.status === HTTP_OK) return this.refresh();
    this.show({ notice: answer.status === HTTP_CONFLICT ? 'name-taken' : 'not-saved' });
  }

  /**
   * Shows `next`, computed from the body `from`, then saves it. A body that is no longer the one
   * shown refuses the change: its slots may stand on other lines now.
   */
  async change(from: string, next: string): Promise<void> {
    if (this.snapshot.state !== 'read') return;
    if (from !== this.snapshot.body) return this.show({ notice: 'changed-elsewhere' });
    if (next === from) return;
    this.previous = from;
    this.show({ body: next, notice: null, canUndo: true });
    await this.save();
  }

  async undo(): Promise<void> {
    if (this.previous === null) return;
    const body = this.previous;
    this.previous = null;
    this.show({ body, notice: null, canUndo: false });
    await this.save();
  }

  /** One save at a time, each against the version the one before returned, until what shows is saved. */
  private async save(): Promise<void> {
    if (this.isSaving) return;
    this.isSaving = true;
    while (this.saved && this.saved.body !== this.snapshot.body) {
      const { body } = this.snapshot;
      const answer = await this.kasten.request<SavedBody>({
        type: 'setBody',
        path: this.path,
        text: body,
        version: this.saved.version,
      });
      if (answer.status === HTTP_OK) this.saved = { body, version: answer.body.version };
      else this.putBack(answer);
    }
    this.isSaving = false;
    void this.catchUp();
  }

  private putBack(answer: Answer<SavedBody>): void {
    // A note rewritten again during the write is refused without its body: nothing was written either.
    const saysWhatItHolds = answer.status === HTTP_CONFLICT && typeof answer.body?.body === 'string';
    if (saysWhatItHolds) this.adopt(answer.body, 'changed-elsewhere');
    else if (this.saved) this.adopt(this.saved, 'not-saved');
  }

  private adopt({ body, version }: SavedBody, notice: Notice | null): void {
    const isSameBody = body === this.snapshot.body;
    if (!isSameBody) this.previous = null;
    this.saved = { body, version };
    this.show({ state: 'read', body, notice, canUndo: this.previous !== null });
  }

  /** The reader must see that a change was not kept: it stays until the next change, not until the next reading. */
  private lostChange(): Notice | null {
    const { notice } = this.snapshot;
    return notice === 'unreachable' || notice === 'name-taken' ? null : notice;
  }

  private forget(): void {
    this.saved = null;
    this.previous = null;
    this.show({ state: 'missing', body: '', canUndo: false });
  }

  private isBusy(): boolean {
    return this.isSaving || this.holds > 0;
  }

  private show(changed: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...changed };
    for (const listener of this.listeners) listener();
  }
}
