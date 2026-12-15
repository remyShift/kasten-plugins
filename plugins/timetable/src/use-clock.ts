import { useEffect, useState } from 'react';
import type { TimetableSession } from './session';

const MINUTE_MS = 60_000;

/**
 * The time, each minute and when the page shows again. The note is read again at the same moments:
 * Kasten sends a plugin nothing after `init`, so this is how a change made in Obsidian comes in.
 */
export function useClock(session: TimetableSession, now: () => Date): Date {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      setTime(now());
      void session.refresh();
    };
    tick();
    const timer = setInterval(tick, MINUTE_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [session, now]);
  return time;
}
