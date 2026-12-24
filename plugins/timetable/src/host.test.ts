import { expect, it } from 'vitest';

it('loads where there is no document', async () => {
  expect(typeof document).toBe('undefined');
  expect(await import('./host')).toHaveProperty('App');
});
