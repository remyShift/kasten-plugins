import { NoteLink } from './context';
import { dayLabel } from './day-label';
import { DaySection } from './DaySection';
import type { Messages } from './i18n/fr';
import type { TrackedTask } from './model';
import { NoMatch } from './NoMatch';
import { historyByDay } from './task-days';
import { Undated } from './TaskLine';
import { useDayFolds } from './use-day-folds';

interface HistoryViewProps {
  tasks: TrackedTask[];
  today: string;
  messages: Messages;
  filtering: boolean;
}

export function HistoryView({ tasks, today, messages, filtering }: HistoryViewProps) {
  const days = historyByDay(tasks);
  const folds = useDayFolds({ filtering });
  if (days.length === 0) return <NoMatch />;
  return (
    <div className="flex flex-col gap-10">
      {days.map((day) => (
        <DaySection
          key={day.day}
          label={dayLabel(day.day, today, messages)}
          open={folds.isOpen(day.day)}
          onToggle={() => folds.toggle(day.day)}
        >
          <ul className="card dotted-rows px-4 py-1.5 *:last:border-b-0">
            {day.entries.map((entry, order) => (
              <li key={`${entry.path}-${order}`} className="py-1.5">
                <span className="font-grotesk font-bold">{messages.pinned.field(entry.status)}</span>{' '}
                <NoteLink path={entry.path}>{entry.title}</NoteLink>
                {!entry.dated && <Undated label={messages.pinned.undated} />}
              </li>
            ))}
          </ul>
        </DaySection>
      ))}
    </div>
  );
}
