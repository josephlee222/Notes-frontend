// What the request (ask.js) says in fewer or other words than the guide does, by the id that it has there. What isn't here comes out of the guide and the catalogue as it is, so nothing that is
// new has to be written down here. null: it is told elsewhere in the request, or nobody needs it. Each is written in the way that becomes blocks.
export const BRIEFS = {
  // When something happens. The parts say themselves what can happen to them.
  when: null,
  'when.pressed': "when.pressed('name', (item, index) => …): a part or a button of the bar was pressed, or Enter in a text field. item and index only in a list.",
  'when.edited': "when.edited('name', (value, item, index) => …): a field was changed. Its data has the new value already.",
  'when.done': "when.done('name', (item, index) => …): the time of a timer is up.",
  'when.moved': "when.moved('name', (item, column, before) => …): a card was moved to another column, or within its own.",
  'when.changes': "when.changes('glasses', (now, before) => …): data changed.",
  'when.opens': "when.opens(() => …): the module opened. In book.js when.opens('book', (book) => …): that screen opened, with what came along.",
  'when.newDay': 'when.newDay((day, before) => …): a new day began; before is the day of the last time. Daily data is still that of the day before here.',
  'when.every': 'when.every(60, () => …): every so many seconds while it is open.',
  'when.notesChange': 'when.notesChange(() => …): notes of the person changed.',
  'when.noteChange': 'when.noteChange((note) => …): the note is there, or its text changed.',
  // Parts and screens
  part: "part('name'): .show() .hide() .enable() .disable() .focus() .set({ text: 'Hi' }) .value",
  'part.show': null, 'part.hide': null, 'part.enable': null, 'part.disable': null, 'part.focus': null, 'part.set': null, 'part.value': null, 'part.node': null, 'part.name': null,
  go: "go('book', book): opens a screen; what comes along is given() there, and given in its sums: {given.title}. \"opens\": \"book\" in a list does the same without code.",
  back: 'back(): the screen before.',
  given: null, screen: null, start: null,
  note: 'note(): the note beside it, or whose menu it is: { id, title, content, tags }.',
  // Data
  data: null, newId: null, plain: null,
  reset: "reset('glasses'): back to what it starts with.",
  // Messages (with \' in t and tn, or texts.test.js takes what is in them for texts of the maker)
  toast: "toast('{title} was deleted', { title: item.title, undo: () => (data.books = before) }): a short message, with Undo when there is undo.",
  tell: "await tell('Title', 'Text')",
  confirm: "await confirm('Delete it?', { ok: 'Delete', danger: true }): true or false.",
  ask: "await ask('What is it called?', { value: item.title }): the text, or null.",
  choose: "await choose('Which size?', ['Small', 'Large']): the one that was picked, or null.",
  t: 't(\'{n} left\', { n }): a text in the person\'s language, for part().set() and data. toast, tell, confirm, ask and choose do it themselves.',
  tn: 'tn(n, \'{n} book\', \'{n} books\')',
  textOf: null,
  // The notes
  'notes.list': "(await notes.list({ label: 'Recipes', query: 'soup', limit: 200 })).notes: [{ id, title, excerpt, tags, color, pinned, reminder_at, edited_at }]; .total is how many there are.",
  'notes.get': '(await notes.get(id)).content: the text of a note, in Markdown.',
  'notes.create': "await notes.create({ title, content, tags: ['Home'] }): gives the new note.",
  'notes.update': 'await notes.update(id, { pinned: true }): or title, content, tags, color, archived, reminder_at.',
  'notes.change': "await notes.change(await notes.get(id), (one) => ({ content: [one.content, '- Milk'].filter(Boolean).join('\\n') })): adds to its text, also while others write.",
  'labels.list': '(await labels.list()).map((one) => one.name): all labels.',
  'ui.openNote': 'await ui.openNote(id)',
  'ui.close': 'ui.close(): closes the panel, or the window of an action.',
  copyText: 'copyText(text)',
  // Functions: what their example in the guide doesn't say, or says at length
  random: 'random(1, 6)', min: 'min(3, 8) = 3', max: 'max(3, 8) = 8', num: 'num(1234.5) = "1,234.5"',
  upper: 'upper(text)', lower: 'lower(text)', trim: 'trim(text)', length: 'length(text)', words: 'words(text): how many', split: "split('a, b', ',')", join: "join(list, ', ')", contains: "contains(title, 'snow')", empty: 'empty(value)',
  count: "count(list), count(list, 'done', true)", sum: "sum(list), sum(list, 'pages')", average: "average(list, 'pages')", first: 'first(list)', last: 'last(list)', lastOf: 'lastOf(list, 7)', sorted: "sorted(list, 'title', down)", where: "where(list, 'done', true): those", find: "find(list, 'id', x): the first",
  pick: 'pick(list): one by chance', shuffle: 'shuffle(list)',
  today: 'today() = "2026-12-30"', now: 'now(): this moment', hour: 'hour(): 0 to 23', addDays: 'addDays(day, 3)', daysBetween: 'daysBetween(from, to) = 7', weekday: "weekday(day), weekday(day, 'short')", weekdayNumber: 'weekdayNumber(day): 1 is Monday', lastDays: 'lastDays(7): days, today last',
  dayOf: null, dayText: 'dayText(day) = "Tomorrow"', timeText: 'timeText(moment) = "14:30"', momentText: 'momentText(moment) = "Today 14:30"', relativeText: 'relativeText(moment) = "3 days ago"', FUNCTIONS: null,
};

/** What of other chapters a small module may need. */
export const MORE = ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.change', 'labels.list', 'ui.openNote', 'ui.close', 'copyText'];

/** Places, by their ids in the catalogue: what one has to know there, and how to get at the note. */
export const AT = {
  page: 'a page of its own, in the menu of the app. It has a bar at the top with the title of the screen.',
  block: 'in the text of a note. It has no bar, and is as tall as its parts: keep it small. What all who read the note share has "keep": "block", and only who may edit the note can change that. It knows nothing of the rest of the note.',
  panel: 'beside a note that is open. In sums that note is note: {note.title}, {words(note.content)} words. In code it is note(), and when.noteChange((note) => …) runs when it is there and each time its text changes.',
  action: "a command in the menu of a note, which is note() in code and note in sums. Its code runs in when.opens(async () => { await notes.change(note(), (one) => ({ content: [one.content, dateText(today())].filter(Boolean).join('\\n') })); toast('Date added'); }). Without parts nothing shows; with parts a window does, until ui.close().",
};

/** What stands in a property, where its name alone would be taken for something else. */
export const STAND = { 'board.empty': 'words in every empty column' };
/** What else one has to know of it. */
export const NOTED = { 'chart.most': 'only so many show, the last ones' };

/** What a part or a property is for, where the maker says it in fewer words: what it shows -> what a model is told. (These words are tested with models, so they stay when the maker's change.) */
export const LONGER = {
  'Cards to drag between columns.': 'Cards in columns, to be dragged from one to the other.',
  'Each thing is a card.': 'A list of things.',
  'Gets the name of the new column.': 'A card that is dragged gets the name of its new column there.',
  'Several pages, one at a time.': 'Several pages in one place.',
  'If empty, the first tab opens.': 'It gets the name of the tab.',
  'If the list ends yesterday, such as glasses.': 'The last one, when the list only has the days before, such as glasses.',
  'If empty, it fits the numbers.': 'The lowest number that shows.',
  'A month to mark and pick days.': 'A month with marks on its days.',
  'Days, or things with a day.': 'A list of days, or of things with a day in them.',
  'Counts down or up, even with the screen off.': 'Counts down or up, also while the screen is off.',
  'Keeps its state in': 'Keeps how it stands in',
  'Goes on while the module is closed.': 'Then it goes on when the module is closed and opened again.',
  'A picture people take or choose.': 'A picture that the person adds, from their device or the camera.',
  'Shows its parts for each thing in a list.': 'The parts in it are drawn for each thing in a list.',
  'Such as not done or contains(title, search).': 'A sum for each thing, such as not done or contains(title, search).',
  'Such as glasses < goal. If empty, always.': 'A sum that is yes or no, such as glasses < goal.',
  'Such as glasses.': 'A number or a sum, such as glasses.',
  'Such as rest / 60.': 'A number or a sum, such as rest / 60.',
  'Such as goal.': 'What is all of it, such as goal.',
  'Numbers, or things with a number.': 'A list of numbers, or of things with a number in them.',
  'A list instead of the texts above.': 'A list, instead of options; of things it keeps the id.',
  'If empty, the highest number.': 'Without one it is the highest number.',
  'Fills the row': 'Takes the room that is left',
  'Words and data: {glasses} of {goal} glasses.': 'Words, with data in them: {glasses} of {goal} glasses.',
  'Parts under each other.': 'Parts under each other, inside a row for example.',
};
