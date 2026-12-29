import { describe, expect, it } from 'vitest';
import { pinnedViewSettings } from './view-settings';

describe('the view settings a project note gives its pinned tab (ADR 0021)', () => {
  it('reads the view, the days before a follow-up, the dated statuses and the colours, by status', () => {
    expect(
      pinnedViewSettings({
        view: 'history',
        followUp: ['Applied: 7', 'Followed up: 14'],
        dates: ['Interview: interview', 'Offer: answer by'],
        dateFormat: 'DD-MM-YYYY',
        colors: ['Rejected: red', 'Interview: green'],
      }),
    ).toEqual({
      view: 'history',
      followUp: { Applied: 7, 'Followed up': 14 },
      dates: { Interview: 'interview', Offer: 'answer by' },
      dateFormat: 'DD-MM-YYYY',
      historyFormat: 'DD-MM-YYYY',
      colors: { Rejected: 'red', Interview: 'green' },
    });
  });

  it('gives the defaults to a note without them, or to no note at all', () => {
    const defaults = {
      view: 'arrivals',
      followUp: {},
      dates: {},
      dateFormat: 'YYYY-MM-DD',
      historyFormat: 'YYYY-MM-DD',
      colors: {},
    };
    expect(pinnedViewSettings({ columns: ['To do'] })).toEqual(defaults);
    expect(pinnedViewSettings(undefined)).toEqual(defaults);
  });

  it('splits a follow-up at its last colon, so a status may hold one', () => {
    expect(pinnedViewSettings({ followUp: ['Step 1: call: 3'] }).followUp).toEqual({ 'Step 1: call': 3 });
  });

  it('leaves out what does not read: a view it does not know, days that are not a whole number above zero', () => {
    const read = pinnedViewSettings({
      view: 'kanban',
      followUp: ['Applied', 'Found: 0', 'Rejected: -2', 'Interview: 1.5', 'Waiting: soon', ': 4', 5, 'Offer: 10'],
    });
    expect(read.view).toBe('arrivals');
    expect(read.followUp).toEqual({ Offer: 10 });
    expect(pinnedViewSettings({ followUp: 'Applied: 7' }).followUp).toEqual({});
  });

  it('leaves out a date with no property, or one that names a property the app keeps', () => {
    const dates = ['Interview', 'Found: ', ': day', 'Applied: status', 'Rejected: history', 'Offer: parent', 7];
    expect(pinnedViewSettings({ dates }).dates).toEqual({});
    expect(pinnedViewSettings({ dates: 'Interview: interview' }).dates).toEqual({});
  });

  it('keeps to YYYY-MM-DD when the format does not write a whole day, or one that would be read as another', () => {
    for (const dateFormat of ['MM-YYYY', 'day', '', 'YYYY-DD-MM', 7])
      expect(pinnedViewSettings({ dateFormat }).dateFormat, String(dateFormat)).toBe('YYYY-MM-DD');
    for (const dateFormat of ['DD/MM/YYYY', 'MM-DD-YYYY', 'D MMMM YYYY'])
      expect(pinnedViewSettings({ dateFormat }).dateFormat).toBe(dateFormat);
  });

  it('reads the days whatever the spacing, the status trimmed', () => {
    expect(pinnedViewSettings({ followUp: ['  Applied :  7 '] }).followUp).toEqual({ Applied: 7 });
  });
});
