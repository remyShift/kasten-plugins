import { createContext, useContext, type ReactNode } from 'react';
import type { Messages } from './i18n/fr';
import type { Kasten } from './kasten';
import type { TimetableSession } from './session';
import type { TextPart } from './text-parts';

/** What every part of the tab reaches. */
export interface Plugin {
  kasten: Kasten;
  messages: Messages;
  session: TimetableSession;
  /** Kasten opens the note a slot's link leads to: the plugin cannot know where it is (ADR 0035). */
  openLink: (link: TextPart) => void;
}

const PluginContext = createContext<Plugin | null>(null);

export function PluginProvider({ plugin, children }: { plugin: Plugin; children: ReactNode }) {
  return <PluginContext value={plugin}>{children}</PluginContext>;
}

export function usePlugin(): Plugin {
  const plugin = useContext(PluginContext);
  if (!plugin) throw new Error('usePlugin needs a PluginProvider above it');
  return plugin;
}
