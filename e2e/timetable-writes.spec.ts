import { expect, test, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = '.cache-e2e/vault/Planning/Emploi du temps.md';
const HEAD =
  '| Horaire | Lun | Mar | Mer | Jeu | Ven | Sam | Dim |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n';
const onDisk = () => readFileSync(FILE, 'utf8');
const plugin = (page: Page) => page.frameLocator('iframe[title="Plugin Timetable"]');
const slot = (page: Page) => plugin(page).getByRole('button', { name: /^Job search, / });

// One story over one note, each test from where the one before left it.
test.describe.configure({ mode: 'serial' });

test('creates its note, then adds a slot typed in the form', async ({ page }) => {
  await page.goto('/plugins/timetable');
  await plugin(page).getByRole('button', { name: 'Créer l’emploi du temps' }).click();
  await expect(plugin(page).getByRole('region', { name: 'Ta semaine type' })).toBeVisible();
  expect(onDisk()).toBe(HEAD);

  await plugin(page).getByRole('button', { name: 'Ajouter un créneau' }).click();
  const form = plugin(page).getByRole('dialog', { name: 'Nouveau créneau' });
  await form.getByLabel('Quoi').fill('[[Job search]]');
  await form.getByLabel('Jour').selectOption('Lundi');
  await form.getByLabel('Début').fill('10h');
  await form.getByLabel('Fin').fill('11h30');
  await form.getByLabel('Fin').press('Enter');
  await expect.poll(onDisk).toBe(`${HEAD}| 10:00-11:30 | [[Job search]] |  |  |  |  |  |  |\n`);
});

test('closes the form once Enter has saved it, the focus back on its slot', async ({ page }) => {
  await page.goto('/plugins/timetable');
  const before = onDisk();
  await slot(page).click();
  await plugin(page).getByLabel('Quoi').fill('Lecture');
  await plugin(page).getByLabel('Quoi').press('Enter');
  await expect.poll(onDisk).toContain('| Lecture |');
  await expect(plugin(page).getByRole('button', { name: /^Lecture, / })).toBeFocused();
  await expect(plugin(page).getByRole('dialog')).toHaveCount(0);
  writeFileSync(FILE, before);
});

test('moves a slot dragged to another day and time, and takes it back', async ({ page }) => {
  await page.goto('/plugins/timetable');
  await slot(page).scrollIntoViewIfNeeded();
  const from = (await slot(page).boundingBox())!;
  const wednesday = (await plugin(page).getByRole('group', { name: 'Mercredi' }).boundingBox())!;
  const [left, top] = [from.x + from.width / 2, from.y + from.height * 0.7];
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + 20, top + 20, { steps: 3 });
  await page.mouse.move(wednesday.x + wednesday.width / 2, top + wednesday.height / 24, { steps: 5 });
  await page.mouse.up();
  const before = `${HEAD}| 10:00-11:30 | [[Job search]] |  |  |  |  |  |  |\n`;
  const moved = `${HEAD}| 11:00-12:30 |  |  | [[Job search]] |  |  |  |  |\n`;
  await expect.poll(onDisk).toBe(moved);
  await expect(plugin(page).getByRole('dialog')).toHaveCount(0);

  await plugin(page).getByRole('button', { name: 'Annuler la dernière modif' }).click();
  await expect.poll(onDisk).toBe(before);
});

test('never writes over a change made in Obsidian, and keeps the text around the table', async ({ page }) => {
  await page.goto('/plugins/timetable');
  await expect(slot(page)).toBeVisible();
  const edited = `# Ma semaine\n\n${onDisk()}\nÀ revoir en janvier.\n`;
  writeFileSync(FILE, edited);
  await slot(page).click();
  await plugin(page).getByRole('button', { name: 'Supprimer' }).click();
  await expect(plugin(page).getByRole('alert')).toContainText('La fiche a changé entre-temps');
  expect(onDisk()).toBe(edited);

  await slot(page).click();
  await plugin(page).getByRole('button', { name: 'Supprimer' }).click();
  await expect.poll(onDisk).toBe(`# Ma semaine\n\n${HEAD}\nÀ revoir en janvier.\n`);
});

test("opens the note a slot's link leads to, outside the plugin's folder", async ({ page }) => {
  writeFileSync(FILE, `${HEAD}| 10:00-11:30 | [[Job search]] |  |  |  |  |  |  |\n`);
  await page.goto('/plugins/timetable');
  await plugin(page).getByRole('button', { name: 'Ouvrir Job search' }).click();
  await expect(page).toHaveURL(/\/notes\/Projects\/Job%20search\/Job%20search$/);
});
