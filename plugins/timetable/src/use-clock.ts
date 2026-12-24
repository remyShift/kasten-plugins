import { useEffect, useEffectEvent, useState, type RefObject } from 'react';
import type { TimetableSession } from './session';

const MINUTE_MS = 60_000;

interface ClockOptions {
  session: TimetableSession;
  page: RefObject<HTMLElement | null>;
  now: () => Date;
}

/**
 * The time, each minute and when the page shows again. The note is read again at the same moments:
 * Kasten sends a plugin nothing after `init`, so this is how a change made in Obsidian comes in.
 */
export function useClock({ session, page, now }: ClockOptions): Date {
  const [time, setTime] = useState(now);
  const tick = useEffectEvent(() => {
    if (isHidden(page.current)) return;
    setTime(now());
    void session.refresh();
  });
  useEffect(() => {
    if (!isHidden(page.current)) void session.refresh();
    const timer = setInterval(() => tick(), MINUTE_MS);
    return () => clearInterval(timer);
  }, [session, page]);
  // After each render: a host may move the page to another window, which has its own document.
  useEffect(() => {
    const shownIn = page.current?.ownerDocument;
    const onVisibilityChange = () => tick();
    shownIn?.addEventListener('visibilitychange', onVisibilityChange);
    return () => shownIn?.removeEventListener('visibilitychange', onVisibilityChange);
  });
  return time;
}

const isHidden = (element: Element | null) => element?.ownerDocument.hidden ?? false;
