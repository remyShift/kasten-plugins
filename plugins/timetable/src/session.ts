import type { Answer, Kasten } from './kasten';

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

export type NoteState = 'loading' | 'missing' | 'unreachable' | 'read';

export type Notice = 'changed-elsewhere' | 'not-saved' | 'unreachable' | 'name-taken';

export interface Snapshot {
  state: NoteState;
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
  private isStale = false;
  private isCatchingUp = false;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly kasten: Kasten,
    private readonly noteName: string,
  ) {
    this.path = `${kasten.init.settings.folder ?? ''}/${noteName}.md`;
  }

  readonly current = () => this.snapshot;

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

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

  /** A body that is no longer the one shown refuses the change: its slots may stand on other lines now. */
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
