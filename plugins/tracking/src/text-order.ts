const COLLATION = new Intl.Collator('en', { sensitivity: 'base' });

export function compareText(left: string, right: string): number {
  return COLLATION.compare(left, right);
}
