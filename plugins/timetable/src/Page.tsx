import type { ReactNode } from 'react';
import { usePlugin } from './context';
import { PageHeader } from './PageHeader';
import type { Snapshot } from './session';
import { emptyTimetable } from './timetable-edit';
import { readTimetable } from './timetable-table';
import { Week } from './Week';

/**
 * As tall as the frame, which fills the window, or as the height a host that draws in less sets as
 * `--view-height`: only the grid scrolls. No top padding: the tab's page in Kasten already sets it. Isolated, so
 * that the grid's layers stay under what the host lays over the page.
 */
export function Page({ snapshot, time, alert }: { snapshot: Snapshot; time: Date; alert: string | null }) {
  const { page } = usePlugin();
  const timetable = snapshot.state === 'read' ? readTimetable(snapshot.body) : null;
  const notice = alert && (
    <p role="alert" className="card border-l-6 border-stamp px-4 py-2.5 text-14">
      {alert}
    </p>
  );
  return (
    <main ref={page} className="isolate mx-auto flex h-[var(--view-height,100dvh)] max-w-page flex-col gap-4 pr-1 pb-4">
      {timetable ? (
        <Week timetable={timetable} snapshot={snapshot} time={time} notice={notice} />
      ) : (
        <>
          <PageHeader />
          {notice}
          <WithoutTimetable state={snapshot.state} />
        </>
      )}
    </main>
  );
}

function WithoutTimetable({ state }: Pick<Snapshot, 'state'>) {
  const { kasten, messages, session } = usePlugin();
  if (state === 'loading') return null;
  if (state === 'unreachable') return <p className="card px-5 py-4">{messages.unreachable}</p>;
  const example = emptyTimetable(messages.timeColumn, messages.dayColumns);
  if (state === 'missing')
    return (
      <Explained {...messages.missing} action={messages.missing.create} onAction={() => void session.create(example)} />
    );
  return (
    <Explained
      {...messages.noTable}
      action={messages.noTable.open}
      onAction={() => void kasten.request({ type: 'openNote', path: session.path })}
    >
      <pre className="overflow-x-auto font-code text-13 leading-code">{example}</pre>
    </Explained>
  );
}

interface ExplainedProps {
  title: string;
  text: (path: string) => string;
  action: string;
  onAction: () => void;
  children?: ReactNode;
}

function Explained({ title, text, action, onAction, children }: ExplainedProps) {
  const { session } = usePlugin();
  return (
    <section className="kraft flex max-w-[46em] flex-col items-start gap-3 px-5.5 py-5 *:max-w-full">
      <h2 className="font-grotesk text-22 font-bold">{title}</h2>
      <p className="leading-cozy">{text(session.path)}</p>
      {children}
      <button type="button" className="btn btn-primary" onClick={onAction}>
        {action}
      </button>
    </section>
  );
}
