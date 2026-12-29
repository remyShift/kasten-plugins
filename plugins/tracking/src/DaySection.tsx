import { useId, useState, type ReactNode } from 'react';

interface DaySectionProps {
  label: string;
  count?: string;
  children: ReactNode;
}

/** Its group is named: a task inside unfolds on `group-data-open`, which any unnamed group above it would trigger. */
export function DaySection({ label, count, children }: DaySectionProps) {
  const contentId = useId();
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={label} data-open={open || undefined} className="group/day">
      <h2 className="font-grotesk text-22 font-bold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen(!open)}
          className="flex w-full cursor-pointer items-baseline gap-2 text-left"
        >
          <Chevron />
          <span className="min-w-0 first-letter:uppercase">
            {label}
            {count && <span className="font-typewriter text-13 font-normal text-muted"> · {count}</span>}
          </span>
        </button>
      </h2>
      <DayContent id={contentId} open={open}>
        {children}
      </DayContent>
    </section>
  );
}

function Chevron() {
  return (
    <span
      aria-hidden="true"
      className="inline-block text-16 text-muted transition-transform duration-300 ease-out group-data-open/day:rotate-90 motion-reduce:transition-none"
    >
      ▸
    </span>
  );
}

function DayContent({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      className="invisible grid grid-rows-[0fr] transition-[grid-template-rows,visibility] duration-300 ease-out group-data-open/day:visible group-data-open/day:grid-rows-[1fr] motion-reduce:transition-none"
    >
      {/* The clip margin keeps in sight the shadow of an unfolded task and the focus rings at the edges. */}
      <div className="min-h-0 overflow-clip [overflow-clip-margin:8px]">
        <div className="-translate-y-2 pt-3 opacity-0 transition-[opacity,translate] duration-300 ease-out group-data-open/day:translate-y-0 group-data-open/day:opacity-100 motion-reduce:transition-none">
          {children}
        </div>
      </div>
    </div>
  );
}
