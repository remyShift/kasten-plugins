import type { Messages } from './fr';

export const en: Messages = {
  noteName: 'Timetable',
  timeColumn: 'Time',
  dayColumns: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  week: 'Your typical week',
  add: 'Add a slot',
  undo: 'Undo the last change',
  unreachable: 'Kasten isn’t answering. I try again every minute.',
  missing: {
    title: 'A week with nothing on it.',
    text: (path: string) =>
      `I keep it in ${path}, a plain table you can edit in Obsidian too. The same week comes back every week.`,
    create: 'Create the timetable',
  },
  noTable: {
    title: 'The note is here, the table isn’t.',
    text: (path: string) =>
      `In ${path}, I look for a table with a column of times, then the seven days. I’m leaving the note alone: add one by hand, like this.`,
    open: 'Open the note',
  },
  unread: {
    count: (count: number) =>
      count > 1 ? `${count} rows of the table I can’t read` : 'One row of the table I can’t read',
    hint: 'I leave them as they are. A row starts with its times, like 09:00-12:00, then one cell per day.',
  },
  notices: {
    'changed-elsewhere':
      'The note changed meanwhile (in Obsidian?). I wrote over nothing: your change isn’t kept, make it again if you still want it.',
    'not-saved': 'Your change couldn’t be saved, so I put things back as they were.',
    unreachable: 'Kasten stopped answering. This is the last version I read.',
    'name-taken': 'A note already has that name, but Kasten doesn’t list it. Pick another name in the settings.',
  },
  slot: (text: string, day: string, range: string) => `${text}, ${day} ${range}`,
  openLink: (name: string) => `Open ${name}`,
  linkMissing: (name: string) => `“${name}” doesn’t lead to any note.`,
  form: {
    create: 'New slot',
    edit: 'Edit the slot',
    text: 'What',
    day: 'Day',
    start: 'Start',
    end: 'End',
    save: 'Save',
    remove: 'Delete',
    close: 'Close',
    noText: 'What is it, though?',
    badTimes: 'Write times like 09:00 or 9h30, the end after the start.',
    taken: (text: string, range: string) => `That spot is taken: ${text}, ${range}.`,
  },
};
