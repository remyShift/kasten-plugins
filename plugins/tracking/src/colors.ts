import type { PropertyValue } from './vault-types';

export const STATUS_COLORS = ['orange', 'blue', 'green', 'purple', 'grey', 'ochre', 'teal', 'red'] as const;
export type StatusColor = (typeof STATUS_COLORS)[number];

const STATUS_COLOR_TOKENS: Record<StatusColor, string> = {
  orange: 'var(--color-drawer-1)',
  blue: 'var(--color-drawer-2)',
  green: 'var(--color-drawer-3)',
  purple: 'var(--color-drawer-4)',
  grey: 'var(--color-drawer-5)',
  ochre: 'var(--color-drawer-6)',
  teal: 'var(--color-drawer-7)',
  red: 'var(--color-alarm)',
};

const PALETTE = [
  'var(--color-drawer-1)',
  'var(--color-drawer-2)',
  'var(--color-drawer-3)',
  'var(--color-drawer-4)',
  'var(--color-drawer-5)',
  'var(--color-drawer-6)',
  'var(--color-drawer-7)',
];
const NO_STATUS_COLOR = 'var(--color-line)';

const isStatusColor = (value: string): value is StatusColor => (STATUS_COLORS as readonly string[]).includes(value);

export function statusColors(columns: string[], picked: Record<string, StatusColor>): Record<string, string> {
  return Object.fromEntries(
    columns.map((status) => {
      const color = Object.hasOwn(picked, status) ? picked[status] : undefined;
      return [status, color ? STATUS_COLOR_TOKENS[color] : positionColor(columns, status)];
    }),
  );
}

export function colorOf(colors: Record<string, string>, status: string): string {
  return (Object.hasOwn(colors, status) ? colors[status] : undefined) ?? NO_STATUS_COLOR;
}

function positionColor(items: string[], item: string): string {
  const position = items.indexOf(item);
  return PALETTE[position % PALETTE.length] ?? NO_STATUS_COLOR;
}

export function columnColorsOf(value: PropertyValue | undefined): Record<string, StatusColor> {
  if (!Array.isArray(value)) return {};
  const colors: Record<string, StatusColor> = {};
  for (const item of value) {
    const read = readItem(item);
    if (read) colors[read.status] = read.color;
  }
  return colors;
}

function readItem(item: PropertyValue): { status: string; color: StatusColor } | null {
  if (typeof item !== 'string') return null;
  const colon = item.lastIndexOf(':');
  const status = item.slice(0, Math.max(colon, 0)).trim();
  const color = item
    .slice(colon + 1)
    .trim()
    .toLowerCase();
  return colon > 0 && status && isStatusColor(color) ? { status, color } : null;
}
