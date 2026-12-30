// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PluginProvider } from './context';
import { fr } from './i18n/fr';
import type { Kasten } from './kasten';
import { trackingOf, type Listing } from './model';
import { Page } from './Page';
import type { Properties } from './vault-types';

const TODAY = new Date(2026, 11, 12, 9);
const note = (title: string, properties: Properties) => ({
  path: `Clients/${title}.md`,
  title,
  properties,
  modified: TODAY.getTime(),
});

afterEach(cleanup);

function renderPage(listing: Listing) {
  const request = vi.fn().mockResolvedValue({ status: 200, body: null });
  const kasten = { init: { locale: 'fr', settings: { folder: 'Clients', tabLabel: 'Clients' } }, request };
  const page = (read: Listing) => (
    <PluginProvider plugin={{ kasten: kasten as unknown as Kasten, messages: fr, reload: async () => {} }}>
      <Page tracking={trackingOf(read, 'Clients', TODAY)} today={TODAY} />
    </PluginProvider>
  );
  const { rerender } = render(page(listing));
  return { request, user: userEvent.setup(), readAgain: (next: Listing) => rerender(page(next)) };
}

describe('Page', () => {
  it('says how many notes it leaves out, and opens the one picked', async () => {
    const { request, user } = renderPage({
      statuses: ['Lead'],
      notes: [note('Ana', { status: 'Lead' }), note('Bo', { statut: 'Lead' }), note('Cleo', {})],
    });
    await user.click(screen.getByText(fr.pinned.withoutStatus(2)));
    await user.click(screen.getByRole('link', { name: 'Bo' }));
    expect(request).toHaveBeenCalledWith({ type: 'openNote', path: 'Clients/Bo.md' });
  });

  it('lists the notes without a status when the folder has no task at all', () => {
    renderPage({ statuses: ['Lead'], notes: [note('Bo', { statut: 'Lead' })] });
    expect(screen.getByText(fr.pinned.noTasks)).toBeTruthy();
    expect(screen.getByText(fr.pinned.withoutStatus(1))).toBeTruthy();
  });

  it('says nothing of it when every note has its status', () => {
    renderPage({ statuses: ['Lead'], notes: [note('Ana', { status: 'Lead' })] });
    expect(screen.queryByText(fr.pinned.withoutStatusHint)).toBeNull();
  });

  const statusButton = (status: string) =>
    within(screen.getByRole('list', { name: fr.pinned.countsLabel })).getByRole('button', {
      name: new RegExp(`^${status} :`),
    });
  const arrivals = () => screen.queryAllByRole('link', { hidden: true }).map((link) => link.textContent);
  const threeLeads = {
    statuses: ['Lead', 'Won', 'Lost'],
    notes: [
      note('Ana', { status: 'Lead', city: 'Lyon', history: ['2026-12-10 Lead'] }),
      note('Bo', { status: 'Won', city: 'Lyon', history: ['2026-12-08 Lead', '2026-12-09 Won'] }),
      note('Cleo', { status: 'Lead', city: 'Paris', history: ['2026-12-07 Lead'] }),
      note('Dan', { status: 'Lead', city: 'Paris', history: ['2026-12-06 Lead'] }),
    ],
  };

  it('keeps the tasks of the status clicked, and gives them all back on a second click', async () => {
    const { user } = renderPage(threeLeads);
    expect(arrivals()).toEqual(['Ana', 'Bo', 'Cleo', 'Dan']);
    await user.click(statusButton('Won'));
    expect(statusButton('Won').getAttribute('aria-pressed')).toBe('true');
    expect(arrivals()).toEqual(['Bo']);
    expect(screen.getByText(fr.pinned.shown(1, 4))).toBeTruthy();
    await user.click(statusButton('Lead'));
    expect(arrivals(), 'one status at a time').toEqual(['Ana', 'Cleo', 'Dan']);
    await user.click(statusButton('Lead'));
    expect(arrivals()).toEqual(['Ana', 'Bo', 'Cleo', 'Dan']);
  });

  it('offers no filter by a status no task has', () => {
    renderPage(threeLeads);
    expect(statusButton('Lost')).toHaveProperty('disabled', true);
    expect(statusButton('Won')).toHaveProperty('disabled', false);
  });

  it('filters the history and the follow-ups too, and keeps the filter from one view to the next', async () => {
    const { user } = renderPage({
      ...threeLeads,
      notes: [...threeLeads.notes, note('Clients', { followUp: ['Lead: 1'] })],
    });
    await user.click(screen.getByRole('button', { name: fr.pinned.views.history }));
    await user.click(statusButton('Won'));
    expect(arrivals(), 'every change of the tasks kept').toEqual(['Fiche du projet', 'Bo', 'Bo']);
    const followUps = screen.getByRole('button', { name: new RegExp(fr.pinned.views.followUps) });
    expect(followUps.textContent).toContain('0');
    await user.click(followUps);
    expect(screen.getByText(fr.pinned.noMatch)).toBeTruthy();
    await user.click(statusButton('Won'));
    expect(arrivals()).toEqual(['Fiche du projet', 'Dan', 'Cleo', 'Ana']);
  });

  it('keeps the tasks that hold the words typed, and says when none does', async () => {
    const { user } = renderPage(threeLeads);
    const search = screen.getByRole('searchbox', { name: fr.pinned.search });
    await user.type(search, 'paris');
    expect(arrivals()).toEqual(['Cleo', 'Dan']);
    await user.type(search, ' seoul');
    expect(screen.getByText(fr.pinned.noMatch)).toBeTruthy();
    await user.clear(search);
    expect(arrivals()).toHaveLength(4);
  });

  it('gives buttons to a property with few values, on top of the status', async () => {
    const { user } = renderPage(threeLeads);
    const cities = within(screen.getByRole('group', { name: 'city' }));
    await user.click(cities.getByRole('button', { name: 'Lyon' }));
    expect(arrivals()).toEqual(['Ana', 'Bo']);
    await user.click(statusButton('Lead'));
    expect(arrivals()).toEqual(['Ana']);
    await user.click(cities.getByRole('button', { name: 'Lyon' }));
    expect(arrivals()).toEqual(['Ana', 'Cleo', 'Dan']);
  });

  it('keeps filtering by a default column once its last task has moved away', async () => {
    const statuses = ['To do', 'In progress', 'Done'];
    const { user, readAgain } = renderPage({ statuses, notes: [note('Ana', { status: 'To do' })] });
    await user.click(statusButton('To do'));
    readAgain({ statuses, notes: [note('Ana', { status: 'In progress' })] });
    expect(statusButton('To do').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(fr.pinned.noMatch)).toBeTruthy();
    await user.click(statusButton('To do'));
    expect(arrivals()).toEqual(['Ana']);
  });

  const dayFolds = () => within(screen.getByRole('main')).getAllByRole('button', { name: /décembre/ });
  const isUnfolded = (fold: HTMLElement) => {
    const content = document.getElementById(fold.getAttribute('aria-controls') ?? '');
    return fold.getAttribute('aria-expanded') === 'true' && content?.hasAttribute('inert') === false;
  };
  const twoDays = {
    statuses: ['Lead'],
    notes: [
      note('Ana', { status: 'Lead', history: ['2026-12-10 Lead'] }),
      note('Bo', { status: 'Lead', history: ['2026-12-08 Lead'] }),
    ],
  };

  it('folds every arrival day at first, and unfolds the one clicked alone', async () => {
    const { user } = renderPage(twoDays);
    expect(dayFolds().map((fold) => fold.textContent)).toEqual([
      expect.stringContaining('jeudi 10 décembre · 1 arrivée'),
      expect.stringContaining('mardi 8 décembre · 1 arrivée'),
    ]);
    expect(dayFolds().map(isUnfolded)).toEqual([false, false]);
    await user.click(dayFolds()[0]!);
    expect(dayFolds().map(isUnfolded)).toEqual([true, false]);
    expect(screen.getByRole('button', { name: fr.pinned.details('Ana') }).getAttribute('aria-expanded')).toBe('false');
    await user.click(dayFolds()[0]!);
    expect(dayFolds().map(isUnfolded)).toEqual([false, false]);
  });

  it('folds every day of the history at first, and unfolds the one clicked alone', async () => {
    const { user } = renderPage(twoDays);
    await user.click(screen.getByRole('button', { name: fr.pinned.views.history }));
    expect(dayFolds().map(isUnfolded)).toEqual([false, false]);
    await user.click(dayFolds()[1]!);
    expect(dayFolds().map(isUnfolded)).toEqual([false, true]);
  });

  it('keeps a day unfolded when the folder is read again', async () => {
    const { user, readAgain } = renderPage(twoDays);
    await user.click(dayFolds()[0]!);
    readAgain({
      ...twoDays,
      notes: [...twoDays.notes, note('Cleo', { status: 'Lead', history: ['2026-12-11 Lead'] })],
    });
    expect(dayFolds().map(isUnfolded)).toEqual([false, true, false]);
  });

  describe('with a filter', () => {
    const searchBox = () => screen.getByRole('searchbox', { name: fr.pinned.search });
    const unfoldedDays = () =>
      dayFolds()
        .filter(isUnfolded)
        .map((fold) => /\d+ décembre/.exec(fold.textContent)?.[0]);

    it('unfolds the days a search keeps, and folds them back once it is emptied', async () => {
      const { user } = renderPage(threeLeads);
      await user.type(searchBox(), 'paris');
      expect(dayFolds()).toHaveLength(2);
      expect(unfoldedDays()).toEqual(['7 décembre', '6 décembre']);
      await user.clear(searchBox());
      expect(dayFolds()).toHaveLength(4);
      expect(unfoldedDays()).toEqual([]);
    });

    it('unfolds the days of the history too', async () => {
      const { user } = renderPage(threeLeads);
      await user.click(screen.getByRole('button', { name: fr.pinned.views.history }));
      await user.type(searchBox(), 'bo');
      expect(unfoldedDays()).toEqual(['9 décembre', '8 décembre']);
      await user.clear(searchBox());
      expect(unfoldedDays()).toEqual([]);
    });

    it('gives back the days unfolded before it, whether they had a match or not', async () => {
      const { user } = renderPage(threeLeads);
      await user.click(dayFolds()[0]!);
      await user.click(dayFolds()[2]!);
      await user.type(searchBox(), 'paris');
      expect(unfoldedDays()).toEqual(['7 décembre', '6 décembre']);
      await user.clear(searchBox());
      expect(unfoldedDays()).toEqual(['10 décembre', '7 décembre']);
    });

    it('gives them back after a search that found nothing', async () => {
      const { user } = renderPage(threeLeads);
      await user.click(dayFolds()[0]!);
      await user.type(searchBox(), 'seoul');
      expect(screen.getByText(fr.pinned.noMatch)).toBeTruthy();
      await user.clear(searchBox());
      expect(unfoldedDays()).toEqual(['10 décembre']);
    });

    it('lets a day be folded by hand, which more words keep and the end of the search forgets', async () => {
      const { user } = renderPage(threeLeads);
      await user.click(dayFolds()[2]!);
      await user.type(searchBox(), 'par');
      await user.click(dayFolds()[0]!);
      expect(unfoldedDays()).toEqual(['6 décembre']);
      await user.type(searchBox(), 'is');
      expect(unfoldedDays()).toEqual(['6 décembre']);
      await user.click(dayFolds()[0]!);
      expect(unfoldedDays(), 'and unfolded again').toEqual(['7 décembre', '6 décembre']);
      await user.click(dayFolds()[0]!);
      await user.clear(searchBox());
      expect(unfoldedDays(), 'as before the search').toEqual(['7 décembre']);
      await user.type(searchBox(), 'paris');
      expect(unfoldedDays(), 'a new search starts afresh').toEqual(['7 décembre', '6 décembre']);
    });

    it('unfolds nothing for spaces alone', async () => {
      const { user } = renderPage(threeLeads);
      await user.type(searchBox(), '  ');
      expect(unfoldedDays()).toEqual([]);
    });

    it('does the same for a status, and gives back a day it emptied', async () => {
      const { user } = renderPage(threeLeads);
      await user.click(dayFolds()[0]!);
      await user.click(statusButton('Won'));
      expect(unfoldedDays()).toEqual(['8 décembre']);
      await user.click(statusButton('Won'));
      expect(unfoldedDays()).toEqual(['10 décembre']);
    });

    it('does the same for the value of a property', async () => {
      const { user } = renderPage(threeLeads);
      const lyon = within(screen.getByRole('group', { name: 'city' })).getByRole('button', { name: 'Lyon' });
      await user.click(lyon);
      expect(unfoldedDays()).toEqual(['10 décembre', '8 décembre']);
      await user.click(lyon);
      expect(unfoldedDays()).toEqual([]);
    });

    it('waits for the last filter to be taken off before it folds the days back', async () => {
      const { user } = renderPage(threeLeads);
      await user.click(statusButton('Lead'));
      await user.type(searchBox(), 'paris');
      await user.click(dayFolds()[0]!);
      await user.clear(searchBox());
      expect(unfoldedDays(), 'the day folded by hand stays so').toEqual(['10 décembre', '6 décembre']);
      await user.click(statusButton('Lead'));
      expect(unfoldedDays()).toEqual([]);
    });
  });

  it('filters by the statuses counted, and moves a task to any', () => {
    renderPage({ statuses: ['To do', 'In progress', 'Done', 'Lead'], notes: [note('Ana', { status: 'Lead' })] });
    const counted = within(screen.getByRole('list', { name: fr.pinned.countsLabel })).getAllByRole('button');
    expect(counted.map((button) => button.textContent)).toEqual(['Lead : 1']);
    const statuses = within(screen.getByRole('combobox', { name: fr.pinned.statusOf('Ana') })).getAllByRole('option');
    expect(statuses.map((option) => option.textContent)).toEqual(['To do', 'In progress', 'Done', 'Lead']);
  });
});
