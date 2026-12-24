import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { usePlugin } from './context';
import { checkDraft, type DraftProblem } from './draft';
import type { Messages } from './i18n/fr';
import { plainText } from './text-parts';
import { formatRange, MINUTES_PER_DAY, type Range } from './time';
import type { Slot, Weekday } from './timetable-table';
import type { Editing, useEditing } from './use-editing';

interface SlotFormProps {
  editor: ReturnType<typeof useEditing>;
  editing: Editing;
  slots: Slot[];
  days: Weekday[];
}

/** The first days' form opens to their right, the last ones' to their left. */
const LAST_COLUMN_OPENING_RIGHT = 3;
const NOON_MINUTES = 720;

/** No `<form>`: the frame's sandbox does not allow forms (ADR 0031), so the browser would never submit one. */
export function SlotForm({ editor, editing, slots, days }: SlotFormProps) {
  const copy = usePlugin().messages.form;
  const [problem, setProblem] = useState<DraftProblem | null>(null);
  const { form, firstField } = useFormInView();
  const save = () => {
    const checked = checkDraft(editing.draft, slots, editing.slot);
    if ('placement' in checked) editor.save(checked.placement);
    else setProblem(checked.problem);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') editor.close();
    if (event.key !== 'Enter' || !isInput(event.target as Element)) return;
    // Saving gives the focus back to the slot, which the same key press would then click.
    event.preventDefault();
    save();
  };
  return (
    <div
      ref={form}
      role="dialog"
      aria-label={editing.slot ? copy.edit : copy.create}
      data-still=""
      data-side={editing.first.column > LAST_COLUMN_OPENING_RIGHT ? 'left' : 'right'}
      className="card absolute z-8 grid w-88 cursor-auto scroll-m-4 grid-cols-2 gap-3 border-2 border-edge p-4 shadow-raised select-text data-[side=left]:right-full data-[side=left]:mr-2 data-[side=right]:left-full data-[side=right]:ml-2"
      style={besideSlot(editing.anchor)}
      onKeyDown={onKeyDown}
    >
      <Fields {...{ editor, editing, days, firstField }} />
      {problem && <Problem problem={problem} />}
      <Actions editor={editor} isNew={editing.slot === null} onSave={save} />
    </div>
  );
}

/** By its name: an element of another window is no instance of this one's classes. */
const isInput = (element: Element) => element.localName === 'input';

/** From the slot's top, or up from its bottom in the second half of the day, so it stays in the grid. */
function besideSlot({ start, end }: Range) {
  return start < NOON_MINUTES
    ? { top: `${(start / MINUTES_PER_DAY) * 100}%` }
    : { bottom: `${(1 - end / MINUTES_PER_DAY) * 100}%` };
}

function useFormInView() {
  const form = useRef<HTMLDivElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    firstField.current?.focus({ preventScroll: true });
    firstField.current?.select();
    form.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, []);
  return { form, firstField };
}

type FieldsProps = Pick<SlotFormProps, 'editor' | 'editing' | 'days'> & {
  firstField: ReturnType<typeof useFormInView>['firstField'];
};

function Fields({ editor, editing: { draft }, days, firstField }: FieldsProps) {
  const { messages } = usePlugin();
  const copy = messages.form;
  return (
    <>
      <label className="col-span-2 grid gap-1 font-grotesk text-13 font-bold">
        {copy.text}
        <input
          ref={firstField}
          className="field font-typewriter text-14 font-normal"
          value={draft.text}
          onChange={(event) => editor.type({ ...draft, text: event.target.value })}
        />
      </label>
      <label className="col-span-2 grid gap-1 font-grotesk text-13 font-bold">
        {copy.day}
        <select
          className="field bg-card font-typewriter text-14 font-normal"
          value={draft.column}
          onChange={(event) => editor.type({ ...draft, column: Number(event.target.value) })}
        >
          {days.map((day, column) => (
            <option key={day} value={column}>
              {messages.days[day]}
            </option>
          ))}
        </select>
      </label>
      <TimeField label={copy.start} value={draft.start} onChange={(start) => editor.type({ ...draft, start })} />
      <TimeField label={copy.end} value={draft.end} onChange={(end) => editor.type({ ...draft, end })} />
    </>
  );
}

interface ActionsProps {
  editor: SlotFormProps['editor'];
  isNew: boolean;
  onSave: () => void;
}

function Actions({ editor, isNew, onSave }: ActionsProps) {
  const copy = usePlugin().messages.form;
  return (
    <div className="col-span-2 flex flex-wrap justify-between gap-2.5">
      <button type="button" className="btn btn-primary btn-sm" onClick={onSave}>
        {copy.save}
      </button>
      {!isNew && (
        <button type="button" className="btn btn-sm" onClick={editor.remove}>
          {copy.remove}
        </button>
      )}
      <button type="button" className="btn btn-sm" onClick={editor.close}>
        {copy.close}
      </button>
    </div>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1 font-grotesk text-13 font-bold">
      {label}
      <input
        className="field font-typewriter text-14 font-normal"
        value={value}
        placeholder="09:00"
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function Problem({ problem }: { problem: DraftProblem }) {
  const copy = usePlugin().messages.form;
  return (
    <p role="alert" className="col-span-2 text-13 text-stamp">
      {problemText(problem, copy)}
    </p>
  );
}

function problemText(problem: DraftProblem, copy: Messages['form']): string {
  if (problem.kind !== 'taken') return copy[problem.kind];
  return copy.taken(plainText(problem.slot.text), formatRange(problem.slot.range));
}
