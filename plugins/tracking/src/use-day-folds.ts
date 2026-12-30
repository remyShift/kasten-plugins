import { useState } from 'react';

interface DayFolds {
  isOpen: (day: string) => boolean;
  toggle: (day: string) => void;
}

/** Folded at first; a filter unfolds the days it keeps, and once off gives back what was unfolded before it. */
export function useDayFolds({ filtering }: { filtering: boolean }): DayFolds {
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const [foldedInFilter, setFoldedInFilter] = useState<string[]>([]);

  if (!filtering && foldedInFilter.length > 0) setFoldedInFilter([]);

  return {
    isOpen: (day) => (filtering ? !foldedInFilter.includes(day) : unfolded.includes(day)),
    toggle: (day) =>
      filtering ? setFoldedInFilter(toggled(foldedInFilter, day)) : setUnfolded(toggled(unfolded, day)),
  };
}

function toggled(days: string[], day: string): string[] {
  return days.includes(day) ? days.filter((other) => other !== day) : [...days, day];
}
