import { expect, test, type Locator, type Page } from '@playwright/test';

const plugin = (page: Page) => page.frameLocator('iframe[title="Plugin Tracking"]');

const shown = (page: Page) =>
  expect(plugin(page).locator('main').getByRole('heading', { name: 'Tracking' })).toBeVisible();

function days(main: Locator) {
  return main.locator('section').evaluateAll((sections) =>
    sections.map((section) => ({
      day: section.querySelector('h2 [aria-hidden] + span')?.textContent?.trim(),
      lines: [...section.querySelectorAll('li')].map((item) => item.textContent?.replace(/\s+/g, ' ').trim()),
    })),
  );
}

const viewText = async (main: Locator) =>
  (await main.locator(':scope > :last-child').innerText()).replace(/\s+/g, ' ').trim();

const unfold = (main: Locator, day: RegExp) => main.getByRole('button', { name: day }).click();

const counts = (main: Locator) =>
  main.getByRole('list', { name: 'Tâches par statut' }).getByRole('listitem').allTextContents();

test('the plugin shows the offers of its folder by the day they arrived, and counts them by status', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Tracking' }).click();
  await shown(page);
  const frame = plugin(page).locator('main');
  await expect(plugin(page).locator('html'), 'read aloud in the reader’s language').toHaveAttribute('lang', 'fr');
  const arrivals = await days(frame);
  expect(arrivals.map(({ day }) => day)).toEqual([
    expect.stringMatching(/^jeudi 10 décembre( 2026)? · 1 arrivée$/),
    expect.stringMatching(/^mardi 8 décembre( 2026)? · 1 arrivée$/),
    expect.stringMatching(/^mardi 1 décembre( 2026)? · 1 arrivée$/),
  ]);
  expect(arrivals.map(({ lines }) => lines[0])).toEqual([
    expect.stringContaining('Globex - Fullstack engineer'),
    expect.stringContaining('Acme - Frontend developer'),
    expect.stringContaining('Initech - Node developer'),
  ]);
  expect(await counts(frame)).toEqual(['Found : 1', 'Applied : 1', 'Followed up : 0', 'Interview : 1', 'Rejected : 0']);
});

test('every day is folded at first, and a click on its heading unfolds it alone, then folds it back', async ({
  page,
}) => {
  await page.goto('/plugins/tracking');
  await shown(page);
  const frame = plugin(page).locator('main');
  const globex = frame.getByRole('link', { name: 'Globex - Fullstack engineer' });
  const acme = frame.getByRole('link', { name: 'Acme - Frontend developer' });
  await expect(globex).toBeHidden();
  await expect(acme).toBeHidden();
  await unfold(frame, /jeudi 10 décembre/);
  await expect(globex).toBeVisible();
  await expect(acme).toBeHidden();
  await expect(frame.getByRole('button', { name: 'Détails de Globex' })).toHaveAttribute('aria-expanded', 'false');
  await unfold(frame, /jeudi 10 décembre/);
  await expect(globex).toBeHidden();
});

test('the plugin shows every status change day by day, and the offers due for a follow-up', async ({ page }) => {
  await page.goto('/plugins/tracking');
  await shown(page);
  const frame = plugin(page).locator('main');
  await frame.getByRole('button', { name: 'Historique' }).click();
  await expect(frame.getByRole('button', { name: 'Historique' })).toHaveAttribute('aria-pressed', 'true');
  await expect(frame.getByRole('button', { name: 'Par jour d’arrivée' })).toHaveAttribute('aria-pressed', 'false');
  expect((await days(frame)).map(({ lines }) => lines)).toEqual([
    ['Interview : Initech - Node developer'],
    ['Found : Globex - Fullstack engineer'],
    ['Applied : Acme - Frontend developer', 'Followed up : Initech - Node developer'],
    ['Found : Acme - Frontend developer'],
    ['Applied : Initech - Node developer'],
    ['Found : Initech - Node developer'],
  ]);
  await frame.getByRole('button', { name: /À relancer/ }).click();
  const followUps = await viewText(frame);
  expect(followUps).toContain('« Applied » : relance au bout de 2 jours');
  expect(followUps).toContain('Acme - Frontend developer');
  expect(followUps).toMatch(/\d+ jours en « Applied » · depuis le mercredi 9 décembre/);
  expect(followUps).not.toContain('Initech');
});

test('a click on a status or a word in the search narrows every view, and a second click gives the offers back', async ({
  page,
}) => {
  await page.goto('/plugins/tracking');
  await shown(page);
  const frame = plugin(page).locator('main');
  const offers = () => frame.locator('section li [id$="-title"]').allTextContents();
  const applied = frame.getByRole('button', { name: 'Applied : 1' });
  await applied.click();
  await expect(applied).toHaveAttribute('aria-pressed', 'true');
  await expect(frame.getByText('1 sur 3')).toBeVisible();
  expect(await offers()).toEqual(['Acme - Frontend developer']);
  await expect(frame.getByRole('link', { name: 'Acme - Frontend developer' }), 'its day unfolded').toBeVisible();
  await expect(frame.getByRole('button', { name: 'Rejected : 0' })).toBeDisabled();
  await frame.getByRole('button', { name: 'Historique' }).click();
  expect((await days(frame)).flatMap(({ lines }) => lines)).toEqual([
    'Applied : Acme - Frontend developer',
    'Found : Acme - Frontend developer',
  ]);
  await applied.click();
  await frame.getByRole('button', { name: 'Par jour d’arrivée' }).click();
  await frame.getByRole('searchbox', { name: 'Chercher dans les fiches' }).fill('GLOBEX lyon');
  await expect(frame.getByText('1 sur 3')).toBeVisible();
  expect(await offers()).toEqual(['Globex - Fullstack engineer']);
});

test('a search unfolds the days with a match, and once emptied gives back those unfolded before it', async ({
  page,
}) => {
  await page.goto('/plugins/tracking');
  await shown(page);
  const frame = plugin(page).locator('main');
  const search = frame.getByRole('searchbox', { name: 'Chercher dans les fiches' });
  const globex = frame.getByRole('link', { name: 'Globex - Fullstack engineer' });
  const acme = frame.getByRole('link', { name: 'Acme - Frontend developer' });
  await unfold(frame, /mardi 8 décembre/);
  await search.fill('globex');
  await expect(globex).toBeVisible();
  await expect(acme).toHaveCount(0);
  await unfold(frame, /jeudi 10 décembre/);
  await expect(globex, 'folded by hand').toBeHidden();
  await search.fill('');
  await expect(acme).toBeVisible();
  await expect(globex).toBeHidden();
});

test("a task's note opens in Kasten, and its offer's address in a new tab", async ({ page }) => {
  await page.context().route('https://example.com/**', (route) => route.fulfill({ body: 'job offer' }));
  await page.goto('/plugins/tracking');
  await shown(page);
  const frame = plugin(page);
  await unfold(frame.locator('main'), /mardi 8 décembre/);
  const opened = page.context().waitForEvent('page');
  await frame.getByRole('link', { name: 'link ↗' }).click();
  const tab = await opened;
  await tab.waitForLoadState();
  expect(tab.url()).toMatch(/^https:\/\/example\.com\/jobs\//);
  await frame.getByRole('link', { name: 'Acme - Frontend developer' }).click();
  await expect(page).toHaveURL(/\/notes\/Projects\/Job%20search\/Acme%20-%20Frontend%20developer$/);
});

test('the plugin fills the screen under the header, with one scroll of its own, its title where the pinned tab has it', async ({
  page,
}) => {
  await page.goto('/pinned/job-search');
  const pinnedTitle = await page.locator('main h1').boundingBox();

  await page.goto('/plugins/tracking');
  await shown(page);
  const frame = await page.locator('iframe[title="Plugin Tracking"]').boundingBox();
  const viewport = page.viewportSize()!;
  expect(frame!.y + frame!.height, 'down to the bottom of the window').toBeCloseTo(viewport.height, 0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight), 'the page itself does not scroll').toBe(
    viewport.height,
  );
  const pluginTitle = await plugin(page).locator('main h1').boundingBox();
  expect(pluginTitle!.y, 'no padding added to the page’s own').toBeCloseTo(pinnedTitle!.y, 0);
});

test('the frame follows a window that gets shorter, which the page alone would not notice', async ({ page }) => {
  await page.goto('/plugins/tracking');
  await shown(page);
  const { width, height } = page.viewportSize()!;
  const shorter = height - 150;
  await page.setViewportSize({ width, height: shorter });
  const frame = page.locator('iframe[title="Plugin Tracking"]');
  await expect
    .poll(async () => {
      const box = await frame.boundingBox();
      return Math.round(box!.y + box!.height);
    }, 'down to the new bottom of the window')
    .toBe(shorter);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
    'the page itself still does not scroll',
  ).toBe(shorter);
});
