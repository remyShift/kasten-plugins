import { columnColorsOf, type StatusColor } from './colors';
import type { Properties, PropertyValue } from './vault-types';

export const PINNED_VIEWS = ['arrivals', 'history', 'followUps'] as const;
export type PinnedView = (typeof PINNED_VIEWS)[number];

export interface PinnedViewSettings {
  view: PinnedView;
  followUp: Record<string, number>;
  colors: Record<string, StatusColor>;
}

const DEFAULT_VIEW: PinnedView = 'arrivals';
const isPinnedView = (value: PropertyValue | undefined): value is PinnedView =>
  typeof value === 'string' && (PINNED_VIEWS as readonly string[]).includes(value);

export function pinnedViewSettings(properties: Properties | undefined): PinnedViewSettings {
  return {
    view: isPinnedView(properties?.view) ? properties.view : DEFAULT_VIEW,
    followUp: followUpOf(properties?.followUp),
    colors: columnColorsOf(properties?.colors),
  };
}

function followUpOf(value: PropertyValue | undefined): Record<string, number> {
  if (!Array.isArray(value)) return {};
  const followUp: Record<string, number> = {};
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const colon = item.lastIndexOf(':');
    const status = item.slice(0, Math.max(colon, 0)).trim();
    const days = item.slice(colon + 1).trim();
    if (colon > 0 && status && /^\d+$/.test(days) && Number(days) > 0) followUp[status] = Number(days);
  }
  return followUp;
}
