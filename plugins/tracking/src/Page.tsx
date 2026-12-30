import { useState } from 'react';
import { ArrivalsView } from './ArrivalsView';
import { NoteLink, usePlugin } from './context';
import { filterTasks, isFiltering } from './filters';
import { FollowUpsView } from './FollowUpsView';
import { HistoryView } from './HistoryView';
import type { Messages } from './i18n/fr';
import { pickView, type Tracking } from './model';
import { NoMatch } from './NoMatch';
import { localDay } from './task-days';
import { FilterBar, StatusButtons, useTaskFilters, type Filters } from './TaskFilters';
import type { PinnedView } from './view-settings';

interface PageParts {
  label: string;
  folder: string;
  tracking: Tracking;
  messages: Messages;
  filters: Filters;
}

const VIEW_BUTTON =
  'cursor-pointer border border-line bg-card px-3 py-2 font-grotesk text-14 font-bold aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent';

export function Page({ tracking, today }: { tracking: Tracking; today: Date }) {
  const { kasten, messages } = usePlugin();
  const [requested, setRequested] = useState<PinnedView | null>(null);
  const filters = useTaskFilters({ tasks: tracking.tasks, columns: tracking.columns });
  const parts = {
    label: kasten.init.settings.tabLabel ?? '',
    folder: kasten.init.settings.folder ?? '',
    tracking,
    messages,
    filters,
  };
  return (
    <main className="mx-auto flex max-w-page flex-col gap-6 pb-16">
      <PageHeader {...parts} />
      <WithoutStatus notes={tracking.withoutStatus} messages={messages} />
      <PageBody {...parts} view={pickView(tracking, requested)} onView={setRequested} today={localDay(today)} />
    </main>
  );
}

function PageHeader({ label, folder, tracking, messages, filters }: PageParts) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow tracking-wide wrap-anywhere">{messages.pinned.folder(folder)}</p>
        <h1 className="font-grotesk text-44 leading-none font-bold tracking-tighter wrap-anywhere">{label}</h1>
        {tracking.project && (
          <p className="font-serif text-16 text-muted italic">
            {messages.pinned.tasks(tracking.tasks.length)}
            {tracking.project.note && (
              <>
                {' · '}
                <NoteLink path={tracking.project.note}>{messages.pinned.projectNote}</NoteLink>
              </>
            )}
          </p>
        )}
      </div>
      <StatusButtons tracking={tracking} current={filters.filter.status} onToggle={filters.toggleStatus} />
    </header>
  );
}

function WithoutStatus({ notes, messages }: { notes: Tracking['withoutStatus']; messages: Messages }) {
  if (notes.length === 0) return null;
  return (
    <details className="text-14">
      <summary className="cursor-pointer text-muted">{messages.pinned.withoutStatus(notes.length)}</summary>
      <div className="card mt-2 px-4 py-3">
        <p>{messages.pinned.withoutStatusHint}</p>
        <ul className="dotted-rows mt-2 *:last:border-b-0">
          {notes.map(({ path, title }) => (
            <li key={path} className="py-1.5">
              <NoteLink path={path}>{title}</NoteLink>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

interface ViewProps {
  view: PinnedView;
  today: string;
}

function PageBody({ view, onView, today, ...parts }: PageParts & ViewProps & { onView: (view: PinnedView) => void }) {
  const { tracking, messages, filters } = parts;
  if (tracking.project === null) return <Missing {...parts} />;
  if (tracking.tasks.length === 0) return <p className="card px-5 py-4">{messages.pinned.noTasks}</p>;
  const tasks = filterTasks(tracking.tasks, filters.filter);
  const followUps = tracking.followUps.filter(({ task }) => tasks.includes(task));
  const kept = { ...tracking, tasks, followUps };
  const hidesFollowUps = tasks.length === 0 || isEmptied(tracking.followUps, followUps);
  return (
    <>
      <ViewButtons {...parts} tracking={kept} current={view} onView={onView} />
      <FilterBar filters={filters} shown={tasks.length} total={tracking.tasks.length} />
      {view === 'followUps' && hidesFollowUps ? (
        <NoMatch />
      ) : (
        <View tracking={kept} messages={messages} view={view} today={today} filtering={isFiltering(filters.filter)} />
      )}
    </>
  );
}

const isEmptied = (all: unknown[], kept: unknown[]) => all.length > 0 && kept.length === 0;

function View({
  tracking,
  messages,
  view,
  today,
  filtering,
}: Pick<PageParts, 'tracking' | 'messages'> & ViewProps & { filtering: boolean }) {
  const { tasks, columns, colors } = tracking;
  if (view === 'arrivals')
    return <ArrivalsView tasks={tasks} columns={columns} colors={colors} today={today} filtering={filtering} />;
  if (view === 'history') return <HistoryView tasks={tasks} today={today} messages={messages} filtering={filtering} />;
  return (
    <FollowUpsView
      followUps={tracking.followUps}
      rules={tracking.followUp}
      columns={columns}
      colors={colors}
      today={today}
      messages={messages}
    />
  );
}

function ViewButtons({
  tracking,
  messages,
  current,
  onView,
}: PageParts & { current: PinnedView; onView: (view: PinnedView) => void }) {
  return (
    <nav aria-label={messages.pinned.viewsLabel} className="flex flex-wrap gap-1.5">
      {tracking.views.map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={view === current}
          className={VIEW_BUTTON}
          onClick={() => onView(view)}
        >
          {messages.pinned.views[view]}
          {view === 'followUps' && (
            <>
              {' '}
              <span className="font-typewriter font-normal">{tracking.followUps.length}</span>
            </>
          )}
        </button>
      ))}
    </nav>
  );
}

function Missing({ folder, tracking, messages }: PageParts) {
  return (
    <section className="kraft max-w-[46em] px-5.5 py-5">
      <h2 className="font-grotesk text-22 font-bold">{messages.pinned.missingTitle}</h2>
      <p className="mt-2.5">{messages.pinned.missing(folder)}</p>
      <pre className="mt-2.5 font-code text-13 leading-code">{`---\nstatus: ${tracking.columns[0]}\n---`}</pre>
      <p className="mt-2.5">{messages.pinned.missingColumns(tracking.expectedNote, tracking.columns)}</p>
    </section>
  );
}
