import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PluginProvider } from './context';
import type { Messages } from './i18n/fr';
import { messagesFor } from './i18n/messages';
import type { Kasten } from './kasten';
import { Page } from './Page';
import { TimetableSession } from './session';
import type { TextPart } from './text-parts';
import { useClock } from './use-clock';

const HTTP_OK = 200;
const systemClock = () => new Date();

export function App({ kasten, now = systemClock }: { kasten: Kasten; now?: () => Date }) {
  const messages = messagesFor(kasten.init.locale);
  const [session] = useState(() => new TimetableSession(kasten, noteName(kasten, messages)));
  const snapshot = useSyncExternalStore(session.subscribe, session.current);
  const page = useRef<HTMLElement>(null);
  // Before the clock's effect, which reads the note: no change falls between the two.
  useEffect(() => kasten.onFolderChange?.(session.folderChanged), [kasten, session]);
  const time = useClock({ session, page, now });
  const [deadLink, setDeadLink] = useState<string | null>(null);

  const openLink = async ({ text, target }: TextPart) => {
    setDeadLink(null);
    const answer = await kasten.request({ type: 'openWikilink', path: session.path, target });
    if (answer.status !== HTTP_OK) setDeadLink(text);
  };
  const notice = snapshot.notice && messages.notices[snapshot.notice];
  return (
    <PluginProvider plugin={{ kasten, messages, session, page, openLink: (link) => void openLink(link) }}>
      <Page snapshot={snapshot} time={time} alert={deadLink ? messages.linkMissing(deadLink) : notice} />
    </PluginProvider>
  );
}

/** As the user would write it in the settings, with or without its extension. */
function noteName(kasten: Kasten, messages: Messages): string {
  return kasten.init.settings.note?.trim().replace(/\.md$/i, '') || messages.noteName;
}
