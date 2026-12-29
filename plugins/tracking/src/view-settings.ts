import { columnColorsOf, type StatusColor } from './colors';
import { isDayFormat, ISO_DAY_FORMAT } from './dates';
import { APP_PROPERTIES } from './filters';
import type { Properties, PropertyValue } from './vault-types';

export const PINNED_VIEWS = ['arrivals', 'history', 'followUps'] as const;
export type PinnedView = (typeof PINNED_VIEWS)[number];

export interface PinnedViewSettings {
  view: PinnedView;
  followUp: Record<string, number>;
  /** The property that holds the date of a status, an interview's for instance. */
  dates: Record<string, string>;
  /** How those dates are written in the notes, in date tokens. */
  dateFormat: string;
  colors: Record<string, StatusColor>;
}

const DEFAULT_VIEW: PinnedView = 'arrivals';
const isPinnedView = (value: PropertyValue | undefined): value is PinnedView =>
  typeof value === 'string' && (PINNED_VIEWS as readonly string[]).includes(value);

export function pinnedViewSettings(properties: Properties | undefined): PinnedViewSettings {
  return {
    view: isPinnedView(properties?.view) ? properties.view : DEFAULT_VIEW,
    followUp: followUpOf(properties?.followUp),
    dates: datesOf(properties?.dates),
    dateFormat: dateFormatOf(properties?.dateFormat),
    colors: columnColorsOf(properties?.colors),
  };
}

function followUpOf(value: PropertyValue | undefined): Record<string, number> {
  const days = settingsByStatus(value).filter(([, text]) => /^\d+$/.test(text) && Number(text) > 0);
  return Object.fromEntries(days.map(([status, text]) => [status, Number(text)]));
}

function datesOf(value: PropertyValue | undefined): Record<string, string> {
  return Object.fromEntries(settingsByStatus(value).filter(([, property]) => !APP_PROPERTIES.has(property)));
}

function dateFormatOf(value: PropertyValue | undefined): string {
  return typeof value === 'string' && value !== '' && isDayFormat(value) ? value : ISO_DAY_FORMAT;
}

/** Split at the last colon, since a status may hold one. */
function settingsByStatus(value: PropertyValue | undefined): [status: string, setting: string][] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): [string, string][] => {
    if (typeof item !== 'string') return [];
    const colon = item.lastIndexOf(':');
    const status = item.slice(0, Math.max(colon, 0)).trim();
    const setting = item.slice(colon + 1).trim();
    return status && setting ? [[status, setting]] : [];
  });
}
