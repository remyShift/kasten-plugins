# Timetable

A plugin for [Kasten](https://github.com/remyShift/kasten), 0.5.0 or later: your typical week as an hour grid, the same every week, to keep open through the day. It lives in one note, as a plain markdown table, so Obsidian shows and edits it too:

```markdown
| Time        | Mon  | Tue    | Wed  | Thu    | Fri           | Sat | Sun |
| ----------- | ---- | ------ | ---- | ------ | ------------- | --- | --- |
| 09:00-12:00 | Work | Work   | Work | Work   | Work          |     |     |
| 18:30-19:30 | Run  | Korean | Run  | Korean | [[Portfolio]] |     |     |
```

On Kasten's settings page, in the Plugins tab, open the registry, install "Timetable", activate it on a folder of its own, and save. Its tab creates the note there: `Timetable.md` (`Emploi du temps.md` when Kasten is in French), or the name you give it in the settings. The plugin writes notes, so Kasten says on its card that it can rewrite those of that folder.

- **Editing**: click an empty spot or draw a range to add a slot, drag a slot to move it, drag its bottom edge to change its end, click it to edit or delete it. The form does all of this from the keyboard too. Two slots cannot overlap, and "Undo the last change" takes back one change. On a touch screen, a finger scrolls the grid and a tap opens the form.
- **Colours**: slots with the same text share a colour. Past seven different texts, some share one.
- **Links**: a `[[link]]` in a slot opens its note.
- **Changes made in Obsidian** show within a minute. If the note changed since the tab read it, a change made in the tab is not kept, and the tab says so.

## The table by hand

The plugin reads the first table of the note with a column of times, then the seven days, in French or English, in full or as three letters, in the order you like. Times read as `09:00-12:00` or `9h-12h30`. A row it cannot read stays as it is, and the tab lists it.

A change rewrites only the rows it touches: the text around the table, the other rows and their spacing stay byte for byte as you wrote them.

## Words

- **Timetable**: the table of one note that gives a typical week, a row per time range and a column per day. Not a calendar: it holds no date.
- **Slot**: a filled cell of a timetable, what one day holds from one time to another. Not an event, a block or a task.

To run your own build, see [the repository's README](../../README.md#working-on-the-official-plugins), with `timetable` in place of `tracking`.
