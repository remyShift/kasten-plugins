// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PluginProvider } from './context';
import { fr } from './i18n/fr';
import type { Answer, Kasten } from './kasten';
import { TaskDate } from './TaskDate';
import type { PropertyValue } from './vault-types';

afterEach(cleanup);

const WRITTEN: Answer = { status: 200, body: { ok: true } };

function renderDate(written: PropertyValue | undefined, answer = WRITTEN, format = 'YYYY-MM-DD') {
  const request = vi.fn(async () => answer);
  const reload = vi.fn(async () => {});
  const kasten = { init: { locale: 'fr' }, request } as unknown as Kasten;
  render(
    <PluginProvider plugin={{ kasten, messages: fr, reload }}>
      <TaskDate path="Jobs/Acme.md" title="Acme" property="interview" format={format} written={written} />
    </PluginProvider>,
  );
  return {
    request,
    reload,
    field: screen.getByLabelText(fr.pinned.dateOf('interview', 'Acme')),
    user: userEvent.setup(),
  };
}

const writing = (day: string | null, expected: PropertyValue | null) => ({
  type: 'setProperties',
  path: 'Jobs/Acme.md',
  set: { interview: day },
  expect: { interview: expected },
});

describe('TaskDate', () => {
  it('writes a day picked in the calendar at once, then reads the folder again', async () => {
    const { request, reload, field } = renderDate(undefined);
    fireEvent.change(field, { target: { value: '2027-01-05' } });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(request).toHaveBeenCalledExactlyOnceWith(writing('2027-01-05', null));
  });

  it('waits for the end of a day typed on the keyboard, whose first digits already read as one', async () => {
    const { request, field } = renderDate('2027-01-05');
    fireEvent.keyDown(field, { key: '1' });
    fireEvent.change(field, { target: { value: '2027-01-01' } });
    fireEvent.change(field, { target: { value: '2027-01-15' } });
    expect(request).not.toHaveBeenCalled();
    fireEvent.blur(field);
    await vi.waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith(writing('2027-01-15', '2027-01-05')));
  });

  it('writes what was typed on Enter, once', async () => {
    const { request, field, user } = renderDate(undefined);
    await user.type(field, '2027-01-05{Enter}');
    await user.tab();
    expect(request).toHaveBeenCalledExactlyOnceWith(writing('2027-01-05', null));
  });

  it('takes the property out of the note when the day is cleared', async () => {
    const { request, field } = renderDate('2027-01-05');
    fireEvent.change(field, { target: { value: '' } });
    await vi.waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith(writing(null, '2027-01-05')));
  });

  it('writes nothing when the field is left as it was', async () => {
    const { request, field, user } = renderDate('2027-01-05');
    await user.click(field);
    await user.tab();
    expect(request).not.toHaveBeenCalled();
  });

  it('shows no day for a value that is not one, and expects it all the same', async () => {
    const { request, field } = renderDate('next week');
    expect(field).toHaveProperty('value', '');
    fireEvent.change(field, { target: { value: '2027-01-05' } });
    await vi.waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith(writing('2027-01-05', 'next week')));
  });

  it('writes the day in the format it is given, and reads it back', async () => {
    const { request, field } = renderDate('15-01-2027', WRITTEN, 'DD-MM-YYYY');
    expect(field).toHaveProperty('value', '2027-01-15');
    fireEvent.change(field, { target: { value: '2027-02-03' } });
    await vi.waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith(writing('03-02-2027', '15-01-2027')));
    expect(field).toHaveProperty('value', '2027-02-03');
  });

  it('reads a day as Obsidian writes it, whatever the format', () => {
    expect(renderDate('2027-01-15', WRITTEN, 'DD-MM-YYYY').field).toHaveProperty('value', '2027-01-15');
  });

  it('shows the day found on disk when it changed meanwhile, and writes nothing over it', async () => {
    const { reload, field } = renderDate(undefined, { status: 409, body: { properties: { interview: '2027-01-08' } } });
    fireEvent.change(field, { target: { value: '2027-01-05' } });
    expect((await screen.findByRole('alert')).textContent).toBe(fr.pinned.dateConflict('2027-01-08'));
    expect(field).toHaveProperty('value', '2027-01-08');
    expect(reload).not.toHaveBeenCalled();
  });

  it('says the change failed, and puts the day back', async () => {
    const { field } = renderDate('2027-01-05', { status: 503, body: { error: 'Kasten did not answer' } });
    fireEvent.change(field, { target: { value: '2027-01-08' } });
    expect((await screen.findByRole('alert')).textContent).toBe(fr.pinned.dateFailed);
    expect(field).toHaveProperty('value', '2027-01-05');
  });
});
