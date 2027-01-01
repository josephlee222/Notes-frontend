// What the maker knows about each part (made/parts has how they work): what it is called, what can be set, what a new one starts with. The planner, the
// blocks, the words table, the checks and the guide all read this, so a new part or property only has to be described here. Names are English, and are
// translated where they show: t(part.name). (catalogue.test.js sees to it that this and made/parts agree.)

// Kinds of properties, and what stands in them:
//   text     words people read, with sums in {…}; translated. long: several lines; raw: not for people, so the same in every language
//   sum      a sum: glasses / goal      yesSum: one that is yes or no
//   data     the name of the data it shows and changes, or item.done in a list. of: the kinds of data that fit
//   list     a sum that gives a list     field: the name of a field of the things in that list (`in`: the property that names the list)
//   choice   one of `options`    icon    { name, d }    yesno    number    screen: the name of a screen
//   options  a list of texts, translated    picture: pictures/cat.webp or an address, sums in {…}    label: a label of the person's notes
// And what else a property may say: start, help, more (it stands under "More"), when(props): only asked for then, min and max of a number, of (on a field and a list
// too: the kinds that fit), optional: true or a function of the properties, for data, a list or a field that may be left empty.
//
// What a part may say besides its props:
//   pressed, edited, done, moved   what can happen to it, see EVENTS: true, or how the planner says it here
//   valued   what part('name').value is: 'number', 'text', 'yesno' or 'date'      does: ['start', …]   what else code and blocks can do with it: part('name').start()
//   needs    ['uploads']: the permissions that a module with such a part asks for
//   holds    other parts can be in it      repeats: they are drawn for each thing of props.items, and a press is about one of them
//   only     ['tab']: what it can hold, when not anything      inside: 'tabs': the only kind it can be in, which has it in its `only`. Elsewhere it becomes a column
//   starts   [{ type, props }]: the parts that a new one has in it
//   tiles    [{ name, icon, about, props }]: its entries in the list of parts, when one isn't enough, or none ([]). What is set in `props.look` tells which one a part is
//   wide     nobody wants it between the buttons of a row      large: only in the bigger of the two builds of what modules run on, see pack/kitFiles.js
const word = (value, name) => ({ value, name });
const GAP = { key: 'gap', kind: 'choice', name: 'Space between', options: [word('none', 'None'), word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium', more: true };
const ALIGN = { key: 'align', kind: 'choice', name: 'Side', options: [word('start', 'Left'), word('center', 'Middle'), word('end', 'Right')], start: 'start' };
const OPENS = { key: 'opens', kind: 'screen', name: 'Opens screen', help: 'Goes there when it is pressed. Without any blocks or code.' };
const LABEL = { key: 'label', kind: 'text', name: 'Label' };
const UNIT = { key: 'unit', kind: 'text', name: 'Unit', help: 'Stands after the number, such as km.', more: true };
const STEP = { key: 'step', kind: 'number', name: 'Each step', start: 1, more: true };
const FIT = { key: 'fit', kind: 'choice', name: 'Fills', options: [word('cover', 'All of the room'), word('contain', 'Show all of it')], start: 'cover', more: true };
const isPie = ({ look }) => look === 'pie';
const notPie = (props) => !isPie(props);
const isDown = ({ way }) => way !== 'up';

/** What can happen to a part, when.pressed('add', …), and how the planner says it. In this order: what a field is there for comes first. */
export const EVENTS = { edited: 'When it is changed', pressed: 'When pressed', done: 'When the time is up', moved: 'When a card was moved' };

export const GROUPS = [
  { id: 'show', name: 'Show' },
  { id: 'press', name: 'Press and fill in' },
  { id: 'arrange', name: 'Arrange' },
];

/** What every part has. */
export const COMMON = [
  { key: 'showWhen', kind: 'yesSum', name: 'Show only when', help: 'A sum that is yes or no, such as glasses < goal. Without one it always shows.' },
  { key: 'grow', kind: 'yesno', name: 'Takes the room that is left', help: 'In a row: as wide as there is room.', inRow: true },
];

export const CATALOGUE = [
  // ---- Show
  {
    type: 'heading', group: 'show', name: 'Heading', icon: 'TitleOutlined', about: 'The name of a screen or of a part of it.',
    props: [
      { key: 'text', kind: 'text', name: 'Text', start: 'Heading' },
      { key: 'size', kind: 'choice', name: 'Size', options: [word('big', 'Big'), word('medium', 'Medium'), word('small', 'Small')], start: 'medium' },
      ALIGN,
    ],
  },
  {
    type: 'text', group: 'show', name: 'Text', icon: 'NotesOutlined', about: 'Words, with data in them: {glasses} of {goal} glasses.',
    props: [
      { key: 'text', kind: 'text', long: true, name: 'Text', start: 'Some words' },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('normal', 'Normal'), word('strong', 'Strong'), word('quiet', 'Quiet'), word('small', 'Small'), word('huge', 'Huge')], start: 'normal' },
      ALIGN,
    ],
  },
  {
    type: 'picture', group: 'show', name: 'Picture', icon: 'ImageOutlined', about: 'A picture of your own, or one from the data.', pressed: true,
    props: [
      { key: 'from', kind: 'picture', name: 'Picture' },
      { key: 'words', kind: 'text', name: 'What is in it', help: "For people who can't see it, and when it can't be shown." },
      { key: 'height', kind: 'choice', name: 'Height', options: [word('icon', 'Icon'), word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large'), word('whole', 'As it is')], start: 'medium' },
      FIT,
    ],
  },
  {
    type: 'progress', group: 'show', name: 'Progress', icon: 'LinearScaleOutlined', about: 'How far something is: a bar or a ring.',
    props: [
      { key: 'value', kind: 'sum', name: 'How far', start: '', help: 'A number or a sum, such as glasses.' },
      { key: 'most', kind: 'sum', name: 'Out of', start: '1', help: 'What is all of it, such as goal.' },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('bar', 'Bar'), word('ring', 'Ring')], start: 'bar' },
      LABEL,
    ],
  },
  {
    type: 'chart', group: 'show', name: 'Chart', icon: 'BarChartOutlined', about: 'The numbers of a list as a picture.', wide: true,
    tiles: [
      { name: 'Bar chart', icon: 'BarChartOutlined', about: 'The numbers of a list as bars.' },
      { name: 'Line chart', icon: 'ShowChartOutlined', about: 'How a number goes up and down, such as a weight.', props: { look: 'line', most: 30 } },
      { name: 'Pie chart', icon: 'DonutLargeOutlined', about: 'What a whole is made of, such as what the money went to.', props: { look: 'pie' } },
    ],
    props: [
      { key: 'look', kind: 'choice', name: 'Look', options: [word('bars', 'Bars'), word('line', 'Line'), word('pie', 'Pie')], start: 'bars' },
      { key: 'values', kind: 'list', name: 'Numbers', help: 'A list of numbers, or of things with a number in them.' },
      { key: 'field', kind: 'field', in: 'values', of: ['number'], name: 'Field with the number', optional: isPie },
      { key: 'most', kind: 'number', name: 'How many at most', start: 7, min: 1, max: 366, when: notPie },
      { key: 'labels', kind: 'choice', name: 'Written below', help: 'With weekdays the last one is today.', options: [word('none', 'Nothing'), word('weekdays', 'Weekdays'), word('numbers', 'Numbers'), word('names', 'A field')], start: 'none', when: notPie },
      { key: 'now', kind: 'sum', name: 'The number of today', help: 'The last one, when the list only has the days before, such as glasses.', when: (props) => notPie(props) && props.labels === 'weekdays' },
      { key: 'nameField', kind: 'field', in: 'values', name: 'Field with the name', when: (props) => isPie(props) || props.labels === 'names' },
      { key: 'mark', kind: 'choice', name: 'Stands out', options: [word('last', 'The last'), word('highest', 'The highest'), word('none', 'None')], start: 'last', more: true, when: notPie },
      { key: 'top', kind: 'sum', name: 'Full height is', help: 'Without one it is the highest number.', more: true, when: (props) => notPie(props) && props.look !== 'line' },
      { key: 'low', kind: 'sum', name: 'Begins at', help: 'The lowest number that shows. Without one it fits the numbers.', more: true, when: (props) => props.look === 'line' },
      { key: 'height', kind: 'choice', name: 'Height', options: [word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium', more: true },
    ],
  },
  {
    type: 'calendar', group: 'show', name: 'Month calendar', icon: 'CalendarMonthOutlined', about: 'A month with marks on its days. A press picks a day.', edited: 'When a day is picked', valued: 'date', wide: true, large: true,
    props: [
      { key: 'marks', kind: 'list', name: 'Marked days', optional: true, help: 'A list of days, or of things with a day in them.' },
      { key: 'field', kind: 'field', in: 'marks', of: ['date', 'text'], name: 'Field with the day' },
      { key: 'data', kind: 'data', of: ['date', 'text'], name: 'Keeps the picked day in', optional: true },
      { key: 'look', kind: 'choice', name: 'Marks', options: [word('dots', 'Dots'), word('filled', 'Filled')], start: 'dots' },
      { key: 'days', kind: 'choice', name: 'Can be picked', options: [word('all', 'All days'), word('past', 'Until today'), word('future', 'From today')], start: 'all', more: true },
    ],
  },
  {
    type: 'timer', group: 'show', name: 'Timer', icon: 'TimerOutlined', about: 'Counts down or up, also while the screen is off.', done: true, valued: 'number', does: ['start', 'pause', 'reset'], wide: true, large: true,
    props: [
      LABEL,
      { key: 'way', kind: 'choice', name: 'Counts', options: [word('down', 'Down'), word('up', 'Up')], start: 'down' },
      { key: 'from', kind: 'sum', name: 'Minutes', start: '5', help: 'A number or a sum, such as rest / 60.', when: isDown },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('ring', 'Ring'), word('plain', 'Only the time')], start: 'ring' },
      { key: 'sound', kind: 'yesno', name: 'Sound when the time is up', start: true, when: isDown },
      { key: 'data', kind: 'data', of: ['text'], name: 'Keeps how it stands in', optional: true, help: 'Then it goes on when the module is closed and opened again.' },
      { key: 'buttons', kind: 'yesno', name: 'Show its buttons', start: true, more: true },
    ],
  },
  { type: 'divider', group: 'show', name: 'Divider', icon: 'HorizontalRuleOutlined', about: 'A thin line between parts.', wide: true, props: [] },

  // ---- Press and fill in
  {
    type: 'button', group: 'press', name: 'Button', icon: 'SmartButtonOutlined', about: 'Does something when it is pressed.', pressed: true,
    props: [
      { key: 'text', kind: 'text', name: 'Text', start: 'Button' },
      { key: 'icon', kind: 'icon', name: 'Icon' },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('filled', 'Filled'), word('tonal', 'Soft'), word('outlined', 'Outlined'), word('text', 'Only text')], start: 'filled' },
      OPENS,
      { key: 'wide', kind: 'yesno', name: 'Full width' },
      { key: 'danger', kind: 'yesno', name: 'For deleting', help: "Red, for what can't be taken back.", more: true },
    ],
  },
  {
    type: 'iconButton', group: 'press', name: 'Icon button', icon: 'AddCircleOutlineOutlined', about: 'A round button with only an icon.', pressed: true,
    props: [
      { key: 'icon', kind: 'icon', name: 'Icon', start: { name: 'Add', d: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z' } },
      { key: 'label', kind: 'text', name: 'What it does', start: 'Add', help: "For people who can't see the icon, and shown on a long press." },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('plain', 'Plain'), word('filled', 'Filled'), word('tonal', 'Soft'), word('outlined', 'Outlined')], start: 'plain' },
      OPENS,
    ],
  },
  {
    type: 'textField', group: 'press', name: 'Text field', icon: 'TextFieldsOutlined', about: 'A line or several lines to write in.', edited: true, pressed: 'When Enter is pressed', valued: 'text',
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['text'], name: 'Keeps its text in' },
      { key: 'hint', kind: 'text', name: 'Hint', help: 'Shows while nothing is written.' },
      { key: 'lines', kind: 'number', name: 'How many lines', start: 1, min: 1, max: 12 },
    ],
  },
  {
    type: 'numberField', group: 'press', name: 'Number', icon: 'PinOutlined', about: 'A number with minus and plus.', edited: true, pressed: 'When Enter is pressed', valued: 'number',
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['number'], name: 'Keeps its number in' },
      { key: 'min', kind: 'sum', name: 'Not less than' },
      { key: 'max', kind: 'sum', name: 'Not more than' },
      STEP,
      UNIT,
    ],
  },
  {
    type: 'slider', group: 'press', name: 'Slider', icon: 'TuneOutlined', about: 'A number, picked by pulling.', edited: true, valued: 'number',
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['number'], name: 'Keeps its number in' },
      { key: 'min', kind: 'sum', name: 'From', start: '0' },
      { key: 'max', kind: 'sum', name: 'To', start: '10' },
      STEP,
      UNIT,
      { key: 'number', kind: 'yesno', name: 'Show the number', start: true, more: true },
    ],
  },
  {
    type: 'rating', group: 'press', name: 'Star rating', icon: 'StarBorderOutlined', about: 'One to five stars.', edited: true, valued: 'number', large: true,
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['number'], name: 'Keeps its number in' },
      { key: 'most', kind: 'number', name: 'How many stars', start: 5, min: 2, max: 10 },
      { key: 'icon', kind: 'icon', name: 'Another icon', more: true },
    ],
  },
  {
    type: 'photo', group: 'press', name: 'Photo', icon: 'AddAPhotoOutlined', about: 'A picture that the person adds, from their device or the camera.', edited: true, valued: 'text', needs: ['uploads'], large: true,
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['text'], name: 'Keeps its address in' },
      { key: 'height', kind: 'choice', name: 'Height', options: [word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium' },
      FIT,
    ],
  },
  {
    type: 'checkbox', group: 'press', name: 'Checkbox', icon: 'CheckBoxOutlined', about: 'Done or not done.', edited: true, valued: 'yesno',
    props: [
      { ...LABEL, start: 'Done' },
      { key: 'data', kind: 'data', of: ['yesno'], name: 'Keeps it in' },
      { key: 'strike', kind: 'yesno', name: 'Strike through when done' },
      { key: 'note', kind: 'text', name: 'Line under it', more: true },
    ],
  },
  {
    type: 'switch', group: 'press', name: 'Switch', icon: 'ToggleOnOutlined', about: 'On or off, such as a setting.', edited: true, valued: 'yesno',
    props: [
      { ...LABEL, start: 'Switch' },
      { key: 'data', kind: 'data', of: ['yesno'], name: 'Keeps it in' },
      { key: 'note', kind: 'text', name: 'Line under it' },
    ],
  },
  {
    type: 'choice', group: 'press', name: 'Choice', icon: 'ArrowDropDownCircleOutlined', about: 'One of several.', edited: true, valued: 'text',
    props: [
      LABEL,
      { key: 'options', kind: 'options', name: 'To choose from', start: ['One', 'Two', 'Three'], when: (props) => !props.from },
      { key: 'data', kind: 'data', of: ['text', 'number'], name: 'Keeps the choice in' },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('menu', 'Menu'), word('buttons', 'Beside each other'), word('list', 'Under each other')], start: 'menu' },
      { key: 'from', kind: 'list', name: 'Choices from data', help: "A list of the module's own instead of the texts above.", more: true },
    ],
  },
  {
    type: 'date', group: 'press', name: 'Date', icon: 'EventOutlined', about: 'A day from the calendar.', edited: true, valued: 'date',
    props: [LABEL, { key: 'data', kind: 'data', of: ['date', 'text'], name: 'Keeps the day in' }],
  },

  // ---- Arrange
  {
    type: 'row', group: 'arrange', name: 'Row', icon: 'ViewWeekOutlined', about: 'Parts beside each other.', holds: true, wide: true,
    props: [
      { ...ALIGN, options: [...ALIGN.options, word('between', 'To both sides')] },
      GAP,
      { key: 'wrap', kind: 'yesno', name: 'Goes on below when it is full', start: true, more: true },
    ],
  },
  {
    type: 'column', group: 'arrange', name: 'Column', icon: 'ViewAgendaOutlined', about: 'Parts under each other, inside a row for example.', holds: true,
    props: [{ ...ALIGN, options: [word('fill', 'Full width'), ...ALIGN.options], start: 'fill' }, { ...GAP, start: 'small' }],
  },
  {
    type: 'card', group: 'arrange', name: 'Card', icon: 'Crop169Outlined', about: 'Parts that belong together, on a card.', holds: true, pressed: true, wide: true,
    props: [
      { key: 'look', kind: 'choice', name: 'Look', options: [word('outlined', 'Card'), word('filled', 'Coloured'), word('plain', 'Plain')], start: 'outlined' },
      OPENS,
      GAP,
    ],
  },
  {
    type: 'grid', group: 'arrange', name: 'Grid', icon: 'GridViewOutlined', about: 'Parts beside and under each other, as many as fit.', holds: true, wide: true,
    props: [{ key: 'cells', kind: 'choice', name: 'Width of each', options: [word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium' }, GAP],
  },
  {
    type: 'list', group: 'arrange', name: 'List', icon: 'FormatListBulletedOutlined', about: 'The parts in it are drawn for each thing in a list. {item} is the thing, {title} one of its fields.', holds: true, pressed: 'When one of them is pressed', repeats: true, wide: true,
    props: [
      { key: 'items', kind: 'list', name: 'The list' },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('lines', 'Lines'), word('cards', 'Cards'), word('plain', 'Plain')], start: 'lines' },
      { key: 'empty', kind: 'text', name: 'When there is nothing', start: 'Nothing here yet' },
      OPENS,
      { key: 'only', kind: 'yesSum', name: 'Only those that', help: 'A sum for each thing, such as not done or contains(title, search).', more: true },
      { key: 'sortBy', kind: 'field', in: 'items', name: 'In order of', more: true },
      { key: 'down', kind: 'yesno', name: 'The other way round', help: 'The last or the highest first.', more: true },
      { key: 'most', kind: 'number', name: 'At most', min: 0, max: 1000, more: true },
    ],
  },
  {
    type: 'board', group: 'arrange', name: 'Board', icon: 'ViewKanbanOutlined', about: 'Cards in columns, to be dragged from one to the other.', holds: true, pressed: 'When a card is pressed', moved: true, repeats: true, wide: true, large: true,
    props: [
      { key: 'items', kind: 'list', of: ['records'], name: 'The cards', help: 'A list of things. Each is a card.' },
      { key: 'field', kind: 'field', in: 'items', of: ['text'], name: 'Field with the column', help: 'A card that is dragged gets the name of its new column there.' },
      { key: 'columns', kind: 'options', name: 'Columns', add: 'Add a column', start: ['To do', 'Doing', 'Done'], when: (props) => !props.from },
      OPENS,
      { key: 'look', kind: 'choice', name: 'Columns stand', options: [word('side', 'Beside each other'), word('under', 'Under each other')], start: 'side' },
      { key: 'empty', kind: 'text', name: 'In an empty column', start: 'Nothing here' },
      { key: 'from', kind: 'list', name: 'Columns from data', help: "A list of the module's own instead of the texts above.", more: true },
      { key: 'only', kind: 'yesSum', name: 'Only those that', help: 'A sum for each thing, such as not done or contains(title, search).', more: true },
      { key: 'menu', kind: 'yesno', name: 'Button to move a card', start: true, help: "For people who can't drag.", more: true },
    ],
  },
  {
    type: 'tabs', group: 'arrange', name: 'Tabs', icon: 'TabOutlined', about: 'Several pages in one place. One shows at a time.', holds: true, only: ['tab'], edited: 'When another tab opens', valued: 'text', wide: true, large: true,
    starts: [{ type: 'tab', props: { text: 'First' } }, { type: 'tab', props: { text: 'Second' } }],
    props: [
      { key: 'look', kind: 'choice', name: 'Look', options: [word('line', 'Line'), word('buttons', 'Buttons')], start: 'line' },
      { key: 'data', kind: 'data', of: ['text'], name: 'Keeps the open tab in', help: 'It gets the name of the tab. Without one, the first is open again each time.', optional: true, more: true },
    ],
  },
  {
    type: 'tab', group: 'arrange', name: 'Tab', icon: 'TabOutlined', about: 'One page of the tabs.', holds: true, inside: 'tabs', tiles: [], does: ['open'], large: true,
    props: [{ key: 'text', kind: 'text', name: 'Text', start: 'Tab' }, { key: 'icon', kind: 'icon', name: 'Icon' }, GAP],
  },
  {
    type: 'notes', group: 'arrange', name: 'Notes', icon: 'StickyNote2Outlined', about: "The person's notes. A press opens the note.", pressed: true, needs: ['notes.read', 'events'], wide: true,
    props: [
      { key: 'label', kind: 'label', name: 'With the label' },
      { key: 'nested', kind: 'yesno', name: 'And the labels under it', when: (props) => !!props.label },
      { key: 'query', kind: 'text', raw: true, name: 'With the words', help: 'May be data, such as {search}.' },
      { key: 'most', kind: 'number', name: 'At most', start: 10, min: 1, max: 100 },
      { key: 'look', kind: 'choice', name: 'Look', options: [word('cards', 'Cards'), word('lines', 'Lines')], start: 'cards' },
      { key: 'excerpt', kind: 'yesno', name: 'Show how it begins', start: true },
      { key: 'empty', kind: 'text', name: 'When there is nothing', start: 'No notes' },
    ],
  },
  { type: 'area', group: 'arrange', name: 'Free area', icon: 'HighlightAltOutlined', about: "Room for code to draw in: part('name').node.", props: [] },
];

export const kindOf = (type) => CATALOGUE.find((k) => k.type === type);
/** What there is to take from the list of parts: { type, group, name, icon, about, props }. Most parts are there once. */
export const TILES = CATALOGUE.flatMap(({ type, group, name, icon, about, tiles = [{}] }) => tiles.map((tile) => ({ type, group, name, icon, about, props: {}, ...tile })));
/** What a part is called and its icon, wherever it shows: those of the tile with its look, or its own. */
export const tileOf = (part) => TILES.findLast(({ type, props }) => type === part.type && (!props.look || props.look === part.props?.look)) || kindOf(part.type) || { name: part.type };
/** What can happen to a part of this kind, as [{ event, name }]. Without a kind it is a button in the app bar: that can only be pressed. */
export const eventsOf = (type) => {
  const kind = type ? kindOf(type) : { pressed: true };
  return Object.keys(EVENTS).filter((event) => kind?.[event]).map((event) => ({ event, name: kind[event] === true ? EVENTS[event] : kind[event] }));
};
export const canHappen = (type, event) => eventsOf(type).some((one) => one.event === event);
/** Whether part('name').start() and the like is of any use with a part of this kind. (Everything that isn't here can be done with any part.) */
const ONLY_SOME = ['start', 'pause', 'reset', 'open'];
export const canDo = (type, what) => !ONLY_SOME.includes(what) || !!kindOf(type)?.does?.includes(what);
/** Whether a part of this kind can be right in one of that kind, or (without one) on the screen itself. */
export const canHold = (outer, type) => {
  const [around, { inside } = {}] = [outer && kindOf(outer), kindOf(type)];
  if (inside && inside !== outer) return false;
  return !around || (around.only ? around.only.includes(type) : !!around.holds);
};
/** All properties of a part, its own and the common ones. */
export const propsOf = (type) => [...(kindOf(type)?.props || []), ...COMMON];
/** What a new one starts with. */
export const startProps = (type) => Object.fromEntries((kindOf(type)?.props || []).filter((p) => p.start != null && p.start !== '').map((p) => [p.key, p.start]));

/** The kinds of data there are. */
export const KINDS = [
  { kind: 'number', name: 'Number', icon: 'PinOutlined', start: 0 },
  { kind: 'text', name: 'Text', icon: 'NotesOutlined', start: '' },
  { kind: 'yesno', name: 'Yes or no', icon: 'CheckBoxOutlined', start: false },
  { kind: 'date', name: 'Day', icon: 'EventOutlined', start: '' },
  { kind: 'list', name: 'List', icon: 'FormatListBulletedOutlined', start: [], about: 'Of numbers or texts.' },
  { kind: 'records', name: 'List of things', icon: 'TableRowsOutlined', start: [], about: 'Each with fields, such as a title and a number.' },
];
/** Where data is kept. */
export const KEEPS = [
  { keep: 'person', name: 'For each person', about: 'The same on all their devices.' },
  { keep: 'block', name: 'In the note', about: 'In the text of the block, so everyone who reads the note sees it.' },
  { keep: 'open', name: 'Only while it is open', about: 'Such as what is typed in a search.' },
];
/** Where a module can show. id: what its files and the code call it; type: the same in module.json. */
export const PLACES = [
  { id: 'page', type: 'page', name: 'Page', icon: 'WebAssetOutlined', about: 'A page of its own, in the menu of the app.', width: 390 },
  { id: 'block', type: 'codeblock', name: 'Block in a note', icon: 'ViewDayOutlined', about: 'In the text of a note, from the Insert menu.', width: 360 },
  { id: 'panel', type: 'panel', name: 'Panel beside a note', icon: 'VerticalSplitOutlined', about: 'Opens beside the note, from its menu.', width: 360 },
  { id: 'action', type: 'note_action', name: "In a note's menu", icon: 'TouchAppOutlined', about: 'Does something with the note, or asks first in a window.', width: 360 },
];
export const placeOf = (id) => PLACES.find((p) => p.id === id);

/** Every English text in here that goes through t(), for the translations: also what a new part starts with. */
export const catalogueWords = () => {
  const props = [...COMMON, ...CATALOGUE.flatMap((part) => part.props)];
  const starts = props.filter(({ kind, start }) => start && ['text', 'options'].includes(kind)).flatMap(({ start }) => start);
  // (Also what is set in the tiles and in the parts that a new one has in it.)
  const given = CATALOGUE.flatMap(({ type, tiles = [], starts: inner = [] }) => [...tiles.map((tile) => ({ type, ...tile })), ...inner]).flatMap(({ type, props: set = {} }) => kindOf(type).props.filter(({ key, kind }) => set[key] && ['text', 'options'].includes(kind)).flatMap(({ key }) => set[key]));
  const events = CATALOGUE.flatMap(({ type }) => eventsOf(type).map(({ name }) => name));
  return [...new Set([...[...GROUPS, ...CATALOGUE, ...TILES, ...KINDS, ...KEEPS, ...PLACES].flatMap(({ name, about }) => [name, about]), ...props.flatMap(({ name, help, add, options = [] }) => [name, help, add, ...options.map((o) => o.name)]), ...starts, ...given, ...Object.values(EVENTS), ...events])].filter(Boolean);
};
