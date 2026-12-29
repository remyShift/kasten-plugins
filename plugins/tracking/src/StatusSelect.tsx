import { useState, type CSSProperties } from 'react';
import { colorOf } from './colors';
import { useMessages, usePlugin } from './context';
import type { Messages } from './i18n/fr';
import type { Kasten } from './kasten';
import { conflictProperties, HTTP_NOT_FOUND, HTTP_OK, same } from './property-answers';
import type { PropertyValue } from './vault-types';

type Problem = { kind: 'conflict'; status: string } | { kind: 'gone' } | { kind: 'failed' };

interface TaskStatus {
  path: string;
  status: string;
  rawStatus: PropertyValue;
}

interface Known {
  raw: PropertyValue | null;
  shown: string;
}

export function StatusSelect({
  path,
  title,
  status,
  rawStatus,
  columns,
  colors,
}: TaskStatus & { title: string; columns: string[]; colors: Record<string, string> }) {
  const messages = useMessages();
  const { known, saving, problem, change } = useStatusChange({ path, status, rawStatus });
  const options = known.shown && !columns.includes(known.shown) ? [...columns, known.shown] : columns;
  return (
    <span className="inline-flex flex-col gap-1">
      <select
        aria-label={messages.pinned.statusOf(title)}
        className="field status-stamp w-auto cursor-pointer bg-card py-1 text-13"
        style={{ '--status': colorOf(colors, known.shown) } as CSSProperties}
        value={known.shown}
        disabled={saving}
        aria-busy={saving}
        onChange={(event) => change(event.target.value)}
      >
        {!known.shown && <option value="" />}
        {options.map((column) => (
          <option key={column} value={column}>
            {column}
          </option>
        ))}
      </select>
      {problem && (
        <span role="alert" className="max-w-[28em] text-13 text-stamp">
          {problemText(problem, messages)}
        </span>
      )}
    </span>
  );
}

function useStatusChange({ path, status, rawStatus }: TaskStatus) {
  const { kasten, reload } = usePlugin();
  const [known, setKnown] = useState<Known>({ raw: rawStatus, shown: status });
  const [seen, setSeen] = useState(rawStatus);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  if (!same(seen, rawStatus)) {
    // A host that tells of changes brings, right after a conflict, the very status its notice is about: that one
    // stays.
    setSeen(rawStatus);
    setKnown({ raw: rawStatus, shown: status });
    if (!kasten.onFolderChange || !same(known.raw, rawStatus)) setProblem(null);
  }

  async function change(next: string) {
    if (next === known.shown) return;
    const previous = known;
    setKnown({ raw: next, shown: next });
    setSaving(true);
    setProblem(null);
    const response = await sendChange(kasten, { path, status: next, expected: previous.raw });
    setSaving(false);
    if (response.status === HTTP_OK) return reload();
    const properties = conflictProperties(response);
    if (!properties) {
      setKnown(previous);
      return setProblem(response.status === HTTP_NOT_FOUND ? { kind: 'gone' } : { kind: 'failed' });
    }
    // No refresh: the answer already says what the disk holds, and a refresh could move the task
    // (out of the follow-ups, to another day) and its notice with it, as if the change had worked.
    setKnown({ raw: properties.status ?? null, shown: statusText(properties.status) });
    setProblem({ kind: 'conflict', status: statusText(properties.status) });
  }

  return { known, saving, problem, change };
}

function sendChange(
  kasten: Kasten,
  { path, status, expected }: { path: string; status: string; expected: PropertyValue | null },
) {
  return kasten.request({ type: 'setProperties', path, set: { status }, expect: { status: expected } });
}

function problemText(problem: Problem, messages: Messages): string {
  if (problem.kind === 'conflict') return messages.pinned.conflict(problem.status);
  return problem.kind === 'gone' ? messages.pinned.gone : messages.pinned.failed;
}

function statusText(value: PropertyValue | undefined): string {
  if (typeof value === 'number') return String(value);
  return typeof value === 'string' ? value.trim() : '';
}
