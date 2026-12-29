import { useRef, useState } from 'react';
import { useMessages, usePlugin } from './context';
import { isoDayOf, writtenDay } from './dates';
import { conflictProperties, HTTP_NOT_FOUND, HTTP_OK, same } from './property-answers';
import type { PropertyValue } from './vault-types';

interface DatedProperty {
  path: string;
  property: string;
  format: string;
  written: PropertyValue | undefined;
}

export function TaskDate({ path, title, property, format, written }: DatedProperty & { title: string }) {
  const messages = useMessages();
  const { day, setDay, save, saving, problem } = useDateChange({ path, property, format, written });
  const typing = useRef(false);
  return (
    <span className="inline-flex flex-col gap-1">
      <label className="inline-flex flex-col items-end gap-1 text-12 tracking-wide text-muted uppercase">
        <span aria-hidden="true">{property}</span>
        <input
          type="date"
          aria-label={messages.pinned.dateOf(property, title)}
          className="field w-auto bg-card py-0.5 text-13"
          value={day}
          disabled={saving}
          aria-busy={saving}
          onPointerDown={() => (typing.current = false)}
          onKeyDown={(event) => {
            typing.current = event.key !== 'Enter';
            if (event.key === 'Enter') void save(event.currentTarget);
          }}
          onChange={(event) => {
            setDay(event.target.value);
            // A day being typed already reads as one at its first digits: it is saved once the field is left.
            if (!typing.current) void save(event.target);
          }}
          onBlur={(event) => void save(event.target)}
        />
      </label>
      {problem && (
        <span role="alert" className="max-w-[28em] text-13 text-stamp">
          {problem}
        </span>
      )}
    </span>
  );
}

function useDateChange({ path, property, format, written }: DatedProperty) {
  const { kasten, messages, reload } = usePlugin();
  const [known, setKnown] = useState<PropertyValue | null>(written ?? null);
  const [seen, setSeen] = useState(written);
  const [day, setDay] = useState(dayOf(written, format));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function show(value: PropertyValue | null) {
    setKnown(value);
    setDay(dayOf(value, format));
  }

  if (!same(seen, written)) {
    setSeen(written);
    show(written ?? null);
    // As for a status: the notice of a conflict stays when the host tells of the very value it is about.
    if (!kasten.onFolderChange || !same(known, written)) setProblem(null);
  }

  async function save({ value, validity }: HTMLInputElement) {
    if (saving || validity.badInput || value === dayOf(known, format)) return;
    const next = value ? writtenDay(value, format) : null;
    setSaving(true);
    setProblem(null);
    const response = await kasten.request({
      type: 'setProperties',
      path,
      set: { [property]: next },
      expect: { [property]: known },
    });
    setSaving(false);
    if (response.status === HTTP_OK) {
      show(next);
      return reload();
    }
    const found = conflictProperties(response);
    show(found ? (found[property] ?? null) : known);
    if (found) return setProblem(messages.pinned.dateConflict(String(found[property] ?? '')));
    setProblem(response.status === HTTP_NOT_FOUND ? messages.pinned.gone : messages.pinned.dateFailed);
  }

  return { day, setDay, save, saving, problem };
}

function dayOf(value: PropertyValue | null | undefined, format: string): string {
  return typeof value === 'string' ? (isoDayOf(value, format) ?? '') : '';
}
