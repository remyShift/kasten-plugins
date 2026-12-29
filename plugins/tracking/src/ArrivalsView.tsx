import { useMessages } from './context';
import { dayLabel } from './day-label';
import { DaySection } from './DaySection';
import type { TrackedTask } from './model';
import { arrivalsByDay, type ArrivedTask } from './task-days';
import { TaskLine, Undated } from './TaskLine';

interface ArrivalsViewProps {
  tasks: TrackedTask[];
  columns: string[];
  colors: Record<string, string>;
  today: string;
}

export function ArrivalsView({ tasks, columns, colors, today }: ArrivalsViewProps) {
  const messages = useMessages();
  return (
    <div className="flex flex-col gap-10">
      {arrivalsByDay(tasks).map((day) => (
        <ArrivalDay
          key={day.day}
          label={dayLabel(day.day, today, messages)}
          tasks={day.tasks}
          columns={columns}
          colors={colors}
          today={today}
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
}: {
  label: string;
  tasks: ArrivedTask<TrackedTask>[];
  columns: string[];
  colors: Record<string, string>;
  today: string;
}) {
  const messages = useMessages();
  return (
    <DaySection label={label} count={messages.pinned.arrivals(tasks.length)}>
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
