// The parts of the layout, made from model/catalogue.js: what it says there is what stands here. Only the examples are written here. Those texts are translated with
// the rest of the maker, so they aren't among the guide's (see words.js).
import { CATALOGUE, COMMON, GROUPS } from '../../model/catalogue.js';
import { p } from './tools.js';

const KINDS = {
  text: 'text', sum: 'sum', yesSum: 'sum, yes or no', data: 'data', list: 'list', field: 'field', choice: 'choice', icon: 'icon', yesno: 'yes or no', number: 'number', screen: 'screen', options: 'list of texts', picture: 'picture', label: 'label',
};
const quote = (value) => (typeof value === 'string' ? `'${value}'` : Array.isArray(value) ? `[${value.map(quote).join(', ')}]` : value?.name ? null : String(value));

/** A property as a row: what it is called in the layout, in code, and what can be picked. auto: its words come from the catalogue. */
const row = (prop) => ({
  ...p(prop.key, KINDS[prop.kind], prop.help || '', prop.start == null || prop.start === '' ? undefined : quote(prop.start)),
  title: prop.name,
  ...(prop.options && { options: prop.options.map(({ value, name }) => ({ value: quote(value), name })) }),
  ...((prop.min != null || prop.max != null) && { range: [prop.min, prop.max] }),
});

// What code does with each: [example, what else to read, more words to find it by, and what else there is to know (this is translated with the guide)].
const MORE = {
  heading: ["part('title').set({ text: 'Well done' });", [], 'title h1'],
  text: ["when.pressed('tip', () => part('hint').set({ text: 'Drink one before lunch' }));", ['sums-in-texts'], 'paragraph label words'],
  picture: ["when.pressed('next', () => part('cover').set({ from: 'pictures/cat.webp' }));", ['uploads.add', 'tip-pictures'], 'image photo img'],
  progress: ["part('bar').set({ value: 'glasses', most: 'goal', look: 'ring' });", ['percent'], 'bar ring loading circle percent'],
  chart: [
    "// Bars: the last seven days\npart('days').set({ values: 'week', labels: 'weekdays', now: 'glasses' });\n// A line: how a weight goes up and down, with the days below\npart('weight').set({ look: 'line', values: 'weights', field: 'kg', labels: 'names', nameField: 'day', most: 30 });\n// A pie: what the money went to. Without `field` it is how many there are of each.\npart('money').set({ look: 'pie', values: 'bills', field: 'price', nameField: 'kind' });",
    ['when.newDay', 'average', 'lists-of-things'],
    'graph diagram statistics bars curve trend donut ring share',
  ],
  calendar: [
    "// The days of things in a list, such as { title, day }, have marks\npart('month').set({ marks: 'plans', field: 'day', look: 'dots' });\nwhen.edited('month', (day) => {\n  // At each press, also on the day that is picked already\n  go('day', day);\n});",
    ['when.edited', 'go', 'dayText', 'parts.date'],
    'month calendar days dates events appointments plan',
  ],
  timer: [
    "// A pause after each set: the button \"Set done\" begins it, and it says when it is over.\nwhen.pressed('set', () => {\n  data.sets += 1;\n  part('rest').reset();\n  part('rest').start();\n});\nwhen.done('rest', () => toast('Go on'));",
    ['when.done', 'part.start', 'part.pause', 'part.reset'],
    'countdown stopwatch clock pomodoro alarm minutes seconds',
    [
      'It is worked out from the clock, so it is right again after the phone slept or the module was closed.',
      { tip: 'Nothing can be heard while the module is closed. For what must not be missed there are the reminders of a note.' },
    ],
  ],
  divider: ["when.changes('compact', (compact) => (compact ? part('line').hide() : part('line').show()));", [], 'line separator hr'],
  button: ["when.pressed('add', () => {\n  data.glasses += 1;\n});", ['when.pressed', 'part.disable'], 'press click action'],
  iconButton: ["when.pressed('star', () => {\n  data.loved = !data.loved;\n  part('star').set({ look: data.loved ? 'filled' : 'plain' });\n});", ['when.pressed'], 'press click round'],
  textField: ["when.pressed('name', () => {\n  // Enter in the field\n  data.books.push({ title: data.name });\n  data.name = '';\n  part('name').focus();\n});", ['when.edited', 'part.focus', 'ask'], 'input write type textarea form'],
  numberField: ["when.edited('goal', (goal) => toast('The goal is {goal} now', { goal }));", ['when.edited', 'number'], 'input stepper plus minus'],
  slider: ["when.edited('pages', (pages) => {\n  // Once, when it is let go. The data follows while it is pulled.\n  if (pages >= data.goal) toast('Goal reached!');\n});", ['when.edited', 'parts.numberField', 'clamp'], 'range pull volume amount'],
  rating: ["when.edited('stars', (stars, book) => {\n  if (stars === 5) book.loved = true;\n});", ['when.edited', 'average'], 'rate rating score review favourite'],
  photo: ["when.edited('cover', (address, book) => {\n  // The address is empty when the picture was taken away.\n  book.hasCover = address !== '';\n});", ['when.edited', 'parts.picture', 'uploads.add', 'permission:uploads'], 'photo camera image upload file take'],
  checkbox: ["when.edited('done', (done, book) => {\n  if (done) book.finished = today();\n});", ['when.edited', 'lists-of-things'], 'check tick todo done'],
  switch: ["when.edited('sound', (on) => toast(on ? 'With sound' : 'Without sound'));", ['when.edited'], 'toggle setting on off'],
  choice: ["when.edited('size', (size) => {\n  data.goal = size === 'Large' ? 6 : 8;\n});", ['when.edited', 'choose'], 'select dropdown radio option menu segmented'],
  date: ["when.edited('due', (day) => {\n  data.left = daysBetween(today(), day);\n});", ['daysBetween', 'dayText', 'parts.calendar'], 'calendar day picker'],
  row: ["part('tools').set({ align: 'between', gap: 'small' });", ['parts.column'], 'horizontal beside flex layout'],
  column: ["part('texts').set({ gap: 'none' });", ['parts.row'], 'vertical stack layout'],
  card: ["when.pressed('tip', () => part('tip').hide());", ['when.pressed'], 'box panel group surface'],
  grid: ["part('covers').set({ cells: 'large' });", ['parts.list'], 'columns tiles gallery'],
  list: ["when.pressed('books', (book) => {\n  book.seen = now();\n});", ['lists-of-things', 'when.pressed', 'sorted'], 'repeat loop rows table items records'],
  board: [
    "when.moved('board', (task, column, before) => {\n  if (column === 'Done') task.finished = today();\n  else if (before === 'Done') task.finished = '';\n});",
    ['when.moved', 'lists-of-things', 'sortable'],
    'kanban cards columns drag drop sort move pipeline',
  ],
  tabs: [
    "when.edited('tabs', (tab) => {\n  // The name of the tab that is open now, such as 'month'\n  if (tab === 'month') data.day = today();\n});\nwhen.pressed('plan', () => part('month').open());",
    ['part.open', 'when.edited', 'part.hide'],
    'pages switch segmented navigation panels views',
  ],
  tab: ["// One that nobody needs yet has no label\nwhen.opens(() => {\n  if (!data.costs.length) part('money').hide();\n});", ['parts.tabs', 'part.open', 'part.hide'], 'page panel'],
  notes: ["when.pressed('recent', (note) => {\n  // Without this, a press opens the note.\n  data.chosen = titleOf(note);\n});", ['notes.list', 'ui.openNote', 'permission:notes.read'], 'note list search label'],
  area: ["when.opens(() => {\n  part('drawing').node.replaceChildren(el('canvas', { width: 300, height: 150 }));\n  const pen = part('drawing').node.firstChild.getContext('2d');\n  pen.fillStyle = theme().colors.accent;\n  pen.fillRect(20, 20, 120, 60);\n});", ['part.node', 'el', 'svg', 'by-hand'], 'custom canvas draw html free div'],
};

const groupName = (id) => GROUPS.find((group) => group.id === id)?.name;
const partEntry = (kind) => {
  const [example, see, find, body] = MORE[kind.type] || ['', [], ''];
  return {
    id: `parts.${kind.type}`, kind: 'field', auto: true, group: groupName(kind.group), title: kind.name, code: kind.type, icon: kind.icon, text: kind.about, find: `part element ${find}`,
    fields: [...kind.props, ...COMMON].map(row), pressed: !!kind.pressed, edited: !!kind.edited, holds: !!kind.holds, body, example: example || undefined, see: [...see, 'part.set'],
  };
};

export default [
  {
    id: 'the-parts', kind: 'topic', title: 'How parts work', code: '', find: 'component widget element layout property name style',
    text: 'Everything on a screen is a part. You set its properties in the layout, and can change any of them from code.',
    body: [
      { heading: 'Names' },
      'Each part has a name, such as `add`. Blocks and code find it by that, so give those that you use a good one. When you rename a part in the layout, blocks and code follow.',
      { heading: 'Properties in code' },
      'In the lists here, the word in the code font is what a property is called in `part(name).set()`. What you set stays until you set it again:',
      { code: "part('add').set({ text: 'One more', look: 'tonal', icon: null });" },
      { list: [
        'A text may have sums in `{…}`, here as well.',
        'A sum is given as a text: `{ value: \'glasses / goal\' }`. A number is fine, too.',
        'Data is given by its name: `{ data: \'goal\' }`, or `item.done` in a list.',
      ] },
      { heading: 'What happens' },
      'Buttons, cards, lists and pictures can be pressed: see `when.pressed()`. Fields, switches and choices can be filled in: see `when.edited()`.',
      { heading: 'Looks' },
      'Parts look like the rest of Notes, in light and in dark, and fit every width. There is no colour to choose. For something of your own there is [the free area](parts.area).',
    ],
    see: ['part', 'part.set', 'when.pressed', 'when.edited', 'sums-in-texts'],
  },
  ...CATALOGUE.map(partEntry),
];
