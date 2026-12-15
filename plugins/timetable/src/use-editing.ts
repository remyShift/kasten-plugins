import { useEffect, useRef, useState } from 'react';
import type { Draft } from './draft';
import type { TimetableSession } from './session';
import type { Range } from './time';
import { addSlot, removeSlot, replaceSlot, type Placement } from './timetable-edit';
import type { Slot } from './timetable-table';

/** The form open on a slot, or on one to add when `slot` is null. */
export interface Editing {
  /** The body the slot was read from: a change is computed from it. */
  body: string;
  slot: Slot | null;
  /** Where the form stands in its day. */
  anchor: Range;
  first: Draft;
  draft: Draft;
}

export function useEditing(session: TimetableSession, body: string) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const release = useRef<(() => void) | null>(null);
  const opener = useRef<Element | null>(null);
  // A form closed by the week leaving the page must not keep the note from being read again.
  useEffect(() => () => release.current?.(), []);

  /** What was typed in an open form is not lost to a click beside it. */
  const hasTyped = editing !== null && JSON.stringify(editing.first) !== JSON.stringify(editing.draft);

  const open = (slot: Slot | null, draft: Draft, anchor: Range) => {
    if (hasTyped) return;
    release.current?.();
    release.current = session.hold();
    opener.current = document.activeElement;
    setEditing({ body, slot, anchor, first: draft, draft });
  };
  const close = () => {
    release.current?.();
    release.current = null;
    setEditing(null);
    if (opener.current instanceof HTMLElement) opener.current.focus();
  };
  const save = (placement: Placement) => {
    if (!editing) return;
    const { body: from, slot } = editing;
    close();
    void session.change(from, slot ? replaceSlot(from, slot, placement) : addSlot(from, placement));
  };
  const remove = () => {
    if (!editing?.slot) return;
    const { body: from, slot } = editing;
    close();
    void session.change(from, removeSlot(from, slot));
  };
  const type = (draft: Draft) => setEditing((shown) => shown && { ...shown, draft });
  return { editing, hasTyped, open, close, save, remove, type };
}
