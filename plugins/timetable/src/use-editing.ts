import { useEffect, useRef, useState, type RefObject } from 'react';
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

interface EditingOptions {
  session: TimetableSession;
  page: RefObject<HTMLElement | null>;
  body: string;
}

export function useEditing({ session, page, body }: EditingOptions) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const release = useRef<(() => void) | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  // A form closed by the week leaving the page must not keep the note from being read again.
  useEffect(() => () => release.current?.(), []);

  /** What was typed in an open form is not lost to a click beside it. */
  const hasTyped = editing !== null && JSON.stringify(editing.first) !== JSON.stringify(editing.draft);

  const open = (slot: Slot | null, draft: Draft, anchor: Range) => {
    if (hasTyped) return;
    release.current?.();
    release.current = session.hold();
    opener.current = focusedBeside(page.current);
    setEditing({ body, slot, anchor, first: draft, draft });
  };
  const close = () => {
    release.current?.();
    release.current = null;
    setEditing(null);
    opener.current?.focus();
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

/** In a shadow root, the document only knows that the focus is somewhere inside it. */
function focusedBeside(element: Element | null): HTMLElement | null {
  const root = element?.getRootNode() as Document | ShadowRoot | undefined;
  return (root?.activeElement ?? null) as HTMLElement | null;
}
