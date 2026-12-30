# Tracking

A small CRM over one folder: job offers, clients, leads, anything that arrives, moves through statuses and needs a follow-up, one note each.

A plugin for [Kasten](https://github.com/remyShift/kasten). On Kasten's settings page, in the Plugins tab, open the registry, install "Tracking", activate it on the folder that holds what you follow, and save. Its tab has three views:

- **By arrival day**: every task under the day it arrived, the date of the first entry of its `history`, else the day its note was last modified (marked `≈`).
- **History**: every status change of every task, day by day, read from `history`. A status changed outside the app has no entry: it shows on the day the note was last modified, marked `≈`.
- **Follow-ups**, offered once the project note sets `followUp`: the tasks still in one of its statuses after that many days, counted from the last entry of their `history` when it names that status, else from the day the note was last modified (no history, or a status changed outside the app).

In the first two views every day is folded at first: a click on its heading unfolds what it holds. While a filter is on, the days it keeps are unfolded, and can still be folded; once the last one is off, the days go back to how they were.

Three filters narrow every view, together. A click on a status count keeps its tasks, a second one gives them all back. The search keeps the tasks whose title or own properties (all but `status`, `history` and `parent`) hold every word typed, whatever the case and the accents. And a property that sorts the tasks in a few groups, a category for instance, has a button for each of its values: at least half of the tasks have it, with two to eight values, each used twice on average.

A note of the folder with no `status`, or one that is neither a text nor a number, is left out: the tab says how many there are, and lists them. The counts show every column you named, in the project note or the config; with Kasten's default columns, only the statuses in use. The plugin knows these defaults by their names: if the config's `projects.columns` starts with the same three (`To do`, `In progress`, `Done`, or `À faire`, `En cours`, `Fait`), name the columns in the project note to keep the empty ones in view.

Each task is a card behind a tab of its status colour: a click on it pulls out its properties, typed on ruled lines, and the dates of its status changes. Its status can be changed from the tab, among the board's columns: the change is written to the note, dated at the end of its `history`, and refused when the status changed on disk meanwhile.

A status can be about a day other than the one it was set on, an interview's for instance. Once the project note's `dates` names a property for it (`"Interview: interview"`), a task in that status has a date field under its status: the day is written to that property, as `interview: 2027-01-05`, or in the `dateFormat` below, and clearing the field takes the property out. The `history` keeps the day the status changed. A tool that writes the notes can fill the property too, in that format; `YYYY-MM-DD` is always read.

From 0.16.0, Kasten dates the `history` in the vault's format, `05-01-2027 Interview` for instance. The plugin reads the entries in that format and in `YYYY-MM-DD`, in one note too. An older Kasten writes `YYYY-MM-DD` and does not give its format: the project note's `dateFormat` is then the other one read.

The plugin reads its folder as any project ([Kasten's ADR 0010](https://github.com/remyShift/kasten/blob/main/docs/adr/0010-tasks-are-notes.md)): one note per thing followed, with a `status` property naming one of the columns, which the project note `<folder>/<folder name>.md` lists in a `columns` property. The same note sets how the plugin reads the folder ([Kasten's ADR 0021](https://github.com/remyShift/kasten/blob/main/docs/adr/0021-a-pinned-tab-is-only-a-folder.md)), each property optional: `view`, the view the tab opens on (`arrivals`, the default, `history`, or `followUps` once `followUp` is set); `followUp`, a list of `Status: days` items, the days a task may stay in a status before it is due for a follow-up; `dates`, a list of `Status: property` items, the property that holds the day a status is about (see above); `dateFormat`, how those days are written, in date tokens such as `DD-MM-YYYY` (by default the vault's format, which Kasten gives from 0.16.0, else `YYYY-MM-DD`); `colors`, a list of `Status: colour` items, the board's column colours ([Kasten's ADR 0020](https://github.com/remyShift/kasten/blob/main/docs/adr/0020-a-project-colours-its-columns-in-its-project-note.md)), which the plugin's statuses take too, a status without one taking the colour of its position. Items split at their last colon; one that does not read is left out. Any other property is the user's own. A tool that writes these notes (a script, a scheduled routine) should create each one once, with its first `history` entry, and leave it alone afterwards: from then on its status and history are the user's.

For example, a job search where a routine files one note per offer in `Routines/Offers/`:

```json
"projects": {
  "pinned": [{ "label": "Job search", "folder": "Routines/Offers" }]
}
```

`Routines/Offers/Offers.md`, the project note:

```markdown
---
columns:
  - Found
  - Applied
  - Followed up
  - Interview
  - Rejected
view: arrivals
followUp:
  - "Applied: 7"
  - "Followed up: 7"
dates:
  - "Interview: interview"
dateFormat: DD-MM-YYYY
colors:
  - "Interview: green"
  - "Rejected: red"
---
```

`Routines/Offers/Acme - Frontend developer.md`, one offer:

```markdown
---
status: Found
company: Acme
position: Frontend developer
location: Lyon
category: Lyon
link: https://example.com/jobs/acme-frontend
history:
  - 2026-12-12 Found
---
What the offer says, in a few lines.
```

- **File name**: `<company> - <position>.md`, unique in the folder (it is the task's title), without the characters a file name or an Obsidian link cannot hold (`/ \ : * ? " < > | # ^ [ ]`).
- **`status`**: the first column (`Found`), written exactly as the project note writes it.
- **`history`**: one entry `YYYY-MM-DD <status>`, the day the offer was found; the plugin adds the next ones. Its day can also be written in the vault's date format (see above). Without it, the offer's arrival follows the note's last change, and its first status change from the plugin becomes its arrival.
- **Other properties** (`company`, `position`, `location`, `category`, `link`...) are free: the search looks through all of them, one with few values gets its buttons, and a property whose whole value is an `http` or `https` address is shown as a link.

To run your own build, see [the repository's README](../../README.md#working-on-the-official-plugins).
