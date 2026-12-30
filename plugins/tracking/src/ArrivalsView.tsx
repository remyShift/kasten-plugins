import { useMessages } from './context';
import { dayLabel } from './day-label';
import { DaySection } from './DaySection';
import type { TrackedTask } from './model';
import { NoMatch } from './NoMatch';
import { arrivalsByDay, type ArrivedTask } from './task-days';
import { TaskLine, Undated } from './TaskLine';
import { useDayFolds } from './use-day-folds';

interface ArrivalsViewProps {
  tasks: TrackedTask[];
  columns: string[];
  colors: Record<string, string>;
  today: string;
  filtering: boolean;
}

export function ArrivalsView({ tasks, columns, colors, today, filtering }: ArrivalsViewProps) {
  const messages = useMessages();
  const days = arrivalsByDay(tasks);
  const folds = useDayFolds({ filtering });
  if (days.length === 0) return <NoMatch />;
  return (
    <div className="flex flex-col gap-10">
      {days.map((day) => (
        <ArrivalDay
          key={day.day}
          label={dayLabel(day.day, today, messages)}
          tasks={day.tasks}
          columns={columns}
          colors={colors}
          today={today}
          open={folds.isOpen(day.day)}
          onToggle={() => folds.toggle(day.day)}
        />
      ))}
    </div>
  );
}

function ArrivalDay({
  label,
  tasks,
  columns,
  colors,
  today,
  open,
  onToggle,
}: {
  label: string;
  tasks: ArrivedTask<TrackedTask>[];
  columns: string[];
  colors: Record<string, string>;
  today: string;
  open: boolean;
  onToggle: () => void;
}) {
  const messages = useMessages();
  return (
    <DaySection label={label} count={messages.pinned.arrivals(tasks.length)} open={open} onToggle={onToggle}>
      <ul className="flex flex-col gap-2">
        {tasks.map((task) => (
          <TaskLine key={task.path} task={task} columns={columns} colors={colors} today={today}>
            {!task.dated && <Undated label={messages.pinned.undatedArrival} />}
          </TaskLine>
        ))}
      </ul>
    </DaySection>
  );
}
