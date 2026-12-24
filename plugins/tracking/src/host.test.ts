import { expect, it } from 'vitest';

it('loads where there is no document', async () => {
  expect(typeof document).toBe('undefined');
  expect(await import('./host')).toMatchObject({ App: expect.any(Function), readFolder: expect.any(Function) });
});
