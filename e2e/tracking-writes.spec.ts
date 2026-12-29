import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const FILE = '.cache-e2e/vault/Projects/Job search/Globex - Fullstack engineer.md';

test('a status changed from the tab is written to the note, dated in its history', async ({ page }) => {
  await page.goto('/plugins/tracking');
  const plugin = page.frameLocator('iframe[title="Plugin Tracking"]');
  await plugin.getByRole('button', { name: /jeudi 10 décembre/ }).click();
  const select = plugin.getByRole('combobox', { name: 'Statut de Globex - Fullstack engineer' });
  await expect(select).toHaveValue('Found');
  await select.selectOption('Interview');
  await expect(select).toHaveValue('Interview');
  await expect.poll(() => readFileSync(FILE, 'utf8')).toMatch(/^---\nstatus: Interview\n/);
  expect(readFileSync(FILE, 'utf8')).toMatch(/  - \d{4}-\d{2}-\d{2} Interview\n/);
});
