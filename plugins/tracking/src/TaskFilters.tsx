import { useState, type CSSProperties } from 'react';
import { useMessages } from './context';
import { NO_FILTER, propertyChoices, type PropertyChoice, type TaskFilter } from './filters';
import type { Tracking } from './model';

/** Raised, as all that can be clicked in Kasten; pressed, it sinks into its shadow and stays inked. */
const STATUS_BUTTON =
  'status-stamp cursor-pointer bg-card px-2.5 py-0.5 text-13 shadow-button-hover aria-pressed:translate-0.5 aria-pressed:bg-[color-mix(in_oklab,var(--status)_25%,var(--color-card))] aria-pressed:shadow-none disabled:cursor-default disabled:bg-transparent disabled:opacity-40 disabled:shadow-none';
const VALUE_BUTTON =
  'cursor-pointer border border-line bg-card px-2.5 py-1 text-13 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent';

export interface Filters {
  filter: TaskFilter;
  offered: PropertyChoice[];
  toggleStatus: (status: string) => void;
  toggleValue: (property: string, value: string) => void;
  search: (text: string) => void;
}

export function useTaskFilters({ tasks, columns }: Pick<Tracking, 'tasks' | 'columns'>): Filters {
  const [chosen, setFilter] = useState<TaskFilter>(NO_FILTER);
  const offered = propertyChoices(tasks);
  // The folder may have changed since the choice: what it no longer offers has no button left to undo it.
  const isOffered = ([property, value]: [string, string]) =>
    offered.some((choice) => choice.property === property && choice.values.includes(value));
  const filter = {
    text: chosen.text,
    status: chosen.status !== null && columns.includes(chosen.status) ? chosen.status : null,
    choices: Object.fromEntries(Object.entries(chosen.choices).filter(isOffered)),
  };
  return {
    filter,
    offered,
    toggleStatus: (status) => setFilter({ ...filter, status: filter.status === status ? null : status }),
    toggleValue: (property, value) => {
      const { [property]: current, ...others } = filter.choices;
      setFilter({ ...filter, choices: current === value ? others : { ...others, [property]: value } });
    },
    search: (text) => setFilter({ ...filter, text }),
  };
}

export function StatusButtons({
  tracking,
  current,
  onToggle,
}: {
  tracking: Tracking;
  current: string | null;
  onToggle: (status: string) => void;
}) {
  const messages = useMessages();
  const { columns, counts, colors } = tracking;
  const countOf = (status: string) => counts.find((counted) => counted.status === status)?.count;
  const shown = columns.filter((status) => countOf(status) !== undefined || status === current);
  if (shown.length === 0) return null;
  return (
    <ul aria-label={messages.pinned.countsLabel} className="flex flex-wrap gap-2 pr-0.5">
      {shown.map((status) => (
        <li key={status}>
          <button
            type="button"
            aria-pressed={status === current}
            disabled={!countOf(status) && status !== current}
            className={STATUS_BUTTON}
            style={{ '--status': colors[status] } as CSSProperties}
            onClick={() => onToggle(status)}
          >
            {messages.pinned.field(status)} {countOf(status) ?? 0}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function FilterBar({ filters, shown, total }: { filters: Filters; shown: number; total: number }) {
  const messages = useMessages();
  const { filter, offered } = filters;
  return (
    <div role="group" aria-label={messages.pinned.filtersLabel} className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <input
        type="search"
        aria-label={messages.pinned.search}
        placeholder={messages.pinned.searchHint}
        className="field max-w-80 py-1.5 text-14"
        value={filter.text}
        onChange={(event) => filters.search(event.target.value)}
      />
      {offered.map(({ property, values }) => (
        <ValueButtons
          key={property}
          property={property}
          values={values}
          current={filter.choices[property]}
          onToggle={(value) => filters.toggleValue(property, value)}
        />
      ))}
      <p className="ml-auto text-13 text-muted">{messages.pinned.shown(shown, total)}</p>
    </div>
  );
}

function ValueButtons({
  property,
  values,
  current,
  onToggle,
}: PropertyChoice & { current: string | undefined; onToggle: (value: string) => void }) {
  return (
    <div role="group" aria-label={property} className="flex flex-wrap items-center gap-1.5">
      <span aria-hidden="true" className="mr-1 text-12 tracking-wide text-muted uppercase">
        {property}
      </span>
      {values.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === current}
          className={VALUE_BUTTON}
          onClick={() => onToggle(value)}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
