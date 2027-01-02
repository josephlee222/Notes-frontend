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
// And what else a property may say: start, was (what it started with in earlier versions: still as good as untouched), help, more (it stands under "More"), when(props): only asked for then, min and max of a number, of (on a field and a list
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
const GAP = { key: 'gap', kind: 'choice', name: 'Spacing', options: [word('none', 'None'), word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium', more: true };
const ALIGN = { key: 'align', kind: 'choice', name: 'Alignment', options: [word('start', 'Left'), word('center', 'Centre'), word('end', 'Right')], start: 'start' };
const OPENS = { key: 'opens', kind: 'screen', name: 'Open screen' };
const LABEL = { key: 'label', kind: 'text', name: 'Label' };
const UNIT = { key: 'unit', kind: 'text', name: 'Unit', help: 'Shown after the number, e.g. km', more: true };
const STEP = { key: 'step', kind: 'number', name: 'Step', start: 1, more: true };
const FIT = { key: 'fit', kind: 'choice', name: 'Fit', options: [word('cover', 'Cover'), word('contain', 'Contain')], start: 'cover', more: true };
const isPie = ({ look }) => look === 'pie';
const notPie = (props) => !isPie(props);
const isDown = ({ way }) => way !== 'up';

/** What can happen to a part, when.pressed('add', …), and how the planner says it. In this order: what a field is there for comes first. */
export const EVENTS = { edited: 'When changed', pressed: 'When pressed', done: 'When timer ends', moved: 'When card is moved' };

export const GROUPS = [
  { id: 'show', name: 'Display' },
  { id: 'press', name: 'Input' },
  { id: 'arrange', name: 'Layout' },
];

/** What every part has. */
export const COMMON = [
  { key: 'showWhen', kind: 'yesSum', name: 'Visible if', help: 'e.g. glasses < goal. If empty, always visible.' },
  { key: 'grow', kind: 'yesno', name: 'Fill row', inRow: true },
];

export const CATALOGUE = [
  // ---- Show
  {
    type: 'heading', group: 'show', name: 'Heading', icon: 'TitleOutlined', about: 'Title of a screen or section',
    props: [
      { key: 'text', kind: 'text', name: 'Text', start: 'Heading' },
      { key: 'size', kind: 'choice', name: 'Size', options: [word('big', 'Large'), word('medium', 'Medium'), word('small', 'Small')], start: 'medium' },
      ALIGN,
    ],
  },
  {
    type: 'text', group: 'show', name: 'Text', icon: 'NotesOutlined', about: 'Text with variables: {glasses} of {goal} glasses',
    props: [
      { key: 'text', kind: 'text', long: true, name: 'Text', start: 'Sample text', was: ['Some words', 'ここに文章が入ります', '一些文字', '一段文字'] },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('normal', 'Normal'), word('strong', 'Bold'), word('quiet', 'Muted'), word('small', 'Small'), word('huge', 'Huge')], start: 'normal' },
      ALIGN,
    ],
  },
  {
    type: 'picture', group: 'show', name: 'Image', icon: 'ImageOutlined', about: 'Image from a file, URL or variable', pressed: true,
    props: [
      { key: 'from', kind: 'picture', name: 'Image' },
      { key: 'words', kind: 'text', name: 'Alt text', help: 'For screen readers' },
      { key: 'height', kind: 'choice', name: 'Height', options: [word('icon', 'Icon'), word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large'), word('whole', 'Original')], start: 'medium' },
      FIT,
    ],
  },
  {
    type: 'progress', group: 'show', name: 'Progress', icon: 'LinearScaleOutlined', about: 'Progress bar or ring',
    props: [
      { key: 'value', kind: 'sum', name: 'Value', start: '', help: 'e.g. glasses' },
      { key: 'most', kind: 'sum', name: 'Maximum', start: '1', help: 'e.g. goal' },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('bar', 'Bar'), word('ring', 'Ring')], start: 'bar' },
      LABEL,
    ],
  },
  {
    type: 'chart', group: 'show', name: 'Chart', icon: 'BarChartOutlined', about: 'List values as a chart', wide: true,
    tiles: [
      { name: 'Bar chart', icon: 'BarChartOutlined', about: 'Numbers of a list as bars' },
      { name: 'Line chart', icon: 'ShowChartOutlined', about: 'Changes over time, e.g. weight', props: { look: 'line', most: 30 } },
      { name: 'Pie chart', icon: 'DonutLargeOutlined', about: 'Shares of a total, e.g. spending', props: { look: 'pie' } },
    ],
    props: [
      { key: 'look', kind: 'choice', name: 'Style', options: [word('bars', 'Bars'), word('line', 'Line'), word('pie', 'Pie')], start: 'bars' },
      { key: 'values', kind: 'list', name: 'Numbers', help: 'List of numbers or records' },
      { key: 'field', kind: 'field', in: 'values', of: ['number'], name: 'Value field', optional: isPie },
      { key: 'most', kind: 'number', name: 'Limit', start: 7, min: 1, max: 366, when: notPie },
      { key: 'labels', kind: 'choice', name: 'Axis labels', help: 'The last weekday is today.', options: [word('none', 'None'), word('weekdays', 'Weekdays'), word('numbers', 'Numbers'), word('names', 'Field')], start: 'none', when: notPie },
      { key: 'now', kind: 'sum', name: "Today's value", help: 'For lists that end yesterday, e.g. glasses', when: (props) => notPie(props) && props.labels === 'weekdays' },
      { key: 'nameField', kind: 'field', in: 'values', name: 'Name field', when: (props) => isPie(props) || props.labels === 'names' },
      { key: 'mark', kind: 'choice', name: 'Highlight', options: [word('last', 'Last'), word('highest', 'Highest'), word('none', 'None')], start: 'last', more: true, when: notPie },
      { key: 'top', kind: 'sum', name: 'Maximum', help: 'Highest value if empty', more: true, when: (props) => notPie(props) && props.look !== 'line' },
      { key: 'low', kind: 'sum', name: 'Minimum', help: 'Automatic if empty', more: true, when: (props) => props.look === 'line' },
      { key: 'height', kind: 'choice', name: 'Height', options: [word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium', more: true },
    ],
  },
  {
    type: 'calendar', group: 'show', name: 'Calendar', icon: 'CalendarMonthOutlined', about: 'Month view with marked dates', edited: 'When date is selected', valued: 'date', wide: true, large: true,
    props: [
      { key: 'marks', kind: 'list', name: 'Marked dates', optional: true, help: 'List of dates or records' },
      { key: 'field', kind: 'field', in: 'marks', of: ['date', 'text'], name: 'Date field' },
      { key: 'data', kind: 'data', of: ['date', 'text'], name: 'Variable', optional: true },
      { key: 'look', kind: 'choice', name: 'Mark style', options: [word('dots', 'Dots'), word('filled', 'Filled')], start: 'dots' },
      { key: 'days', kind: 'choice', name: 'Selectable dates', options: [word('all', 'All'), word('past', 'Until today'), word('future', 'From today')], start: 'all', more: true },
    ],
  },
  {
    type: 'timer', group: 'show', name: 'Timer', icon: 'TimerOutlined', about: 'Countdown or stopwatch', done: true, valued: 'number', does: ['start', 'pause', 'reset'], wide: true, large: true,
    props: [
      LABEL,
      { key: 'way', kind: 'choice', name: 'Mode', options: [word('down', 'Countdown'), word('up', 'Stopwatch')], start: 'down' },
      { key: 'from', kind: 'sum', name: 'Minutes', start: '5', help: 'e.g. rest / 60', when: isDown },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('ring', 'Ring'), word('plain', 'Time only')], start: 'ring' },
      { key: 'sound', kind: 'yesno', name: 'Sound at end', start: true, when: isDown },
      { key: 'data', kind: 'data', of: ['text'], name: 'Variable', optional: true, help: 'Runs while the module is closed' },
      { key: 'buttons', kind: 'yesno', name: 'Show buttons', start: true, more: true },
    ],
  },
  { type: 'divider', group: 'show', name: 'Divider', icon: 'HorizontalRuleOutlined', about: 'Line between components', wide: true, props: [] },

  // ---- Press and fill in
  {
    type: 'button', group: 'press', name: 'Button', icon: 'SmartButtonOutlined', about: 'Runs an action when pressed', pressed: true,
    props: [
      { key: 'text', kind: 'text', name: 'Text', start: 'Button' },
      { key: 'icon', kind: 'icon', name: 'Icon' },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('filled', 'Filled'), word('tonal', 'Soft'), word('outlined', 'Outlined'), word('text', 'Text')], start: 'filled' },
      OPENS,
      { key: 'wide', kind: 'yesno', name: 'Full width' },
      { key: 'danger', kind: 'yesno', name: 'Destructive action', help: 'Shown in red', more: true },
    ],
  },
  {
    type: 'iconButton', group: 'press', name: 'Icon button', icon: 'AddCircleOutlineOutlined', about: 'Round button with only an icon', pressed: true,
    props: [
      { key: 'icon', kind: 'icon', name: 'Icon', start: { name: 'Add', d: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z' } },
      { key: 'label', kind: 'text', name: 'Label', start: 'Add', help: 'Tooltip and screen reader text' },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('plain', 'Plain'), word('filled', 'Filled'), word('tonal', 'Soft'), word('outlined', 'Outlined')], start: 'plain' },
      OPENS,
    ],
  },
  {
    type: 'textField', group: 'press', name: 'Text field', icon: 'TextFieldsOutlined', about: 'Single-line or multiline text input', edited: true, pressed: 'When Enter is pressed', valued: 'text',
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['text'], name: 'Variable' },
      { key: 'hint', kind: 'text', name: 'Placeholder', help: 'Shown while empty' },
      { key: 'lines', kind: 'number', name: 'Number of lines', start: 1, min: 1, max: 12 },
    ],
  },
  {
    type: 'numberField', group: 'press', name: 'Number', icon: 'PinOutlined', about: 'Number input with − and + buttons', edited: true, pressed: 'When Enter is pressed', valued: 'number',
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['number'], name: 'Variable' },
      { key: 'min', kind: 'sum', name: 'Minimum' },
      { key: 'max', kind: 'sum', name: 'Maximum' },
      STEP,
      UNIT,
    ],
  },
  {
    type: 'slider', group: 'press', name: 'Slider', icon: 'TuneOutlined', about: 'Number selected by dragging', edited: true, valued: 'number',
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['number'], name: 'Variable' },
      { key: 'min', kind: 'sum', name: 'Minimum', start: '0' },
      { key: 'max', kind: 'sum', name: 'Maximum', start: '10' },
      STEP,
      UNIT,
      { key: 'number', kind: 'yesno', name: 'Show value', start: true, more: true },
    ],
  },
  {
    type: 'rating', group: 'press', name: 'Star rating', icon: 'StarBorderOutlined', about: 'One to five stars', edited: true, valued: 'number', large: true,
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['number'], name: 'Variable' },
      { key: 'most', kind: 'number', name: 'Number of stars', start: 5, min: 2, max: 10 },
      { key: 'icon', kind: 'icon', name: 'Custom icon', more: true },
    ],
  },
  {
    type: 'photo', group: 'press', name: 'Photo', icon: 'AddAPhotoOutlined', about: 'Image from camera or device', edited: true, valued: 'text', needs: ['uploads'], large: true,
    props: [
      LABEL,
      { key: 'data', kind: 'data', of: ['text'], name: 'Variable' },
      { key: 'height', kind: 'choice', name: 'Height', options: [word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium' },
      FIT,
    ],
  },
  {
    type: 'checkbox', group: 'press', name: 'Checkbox', icon: 'CheckBoxOutlined', about: 'Done or not done', edited: true, valued: 'yesno',
    props: [
      { ...LABEL, start: 'Done' },
      { key: 'data', kind: 'data', of: ['yesno'], name: 'Variable' },
      { key: 'strike', kind: 'yesno', name: 'Strikethrough when checked' },
      { key: 'note', kind: 'text', name: 'Helper text', more: true },
    ],
  },
  {
    type: 'switch', group: 'press', name: 'Switch', icon: 'ToggleOnOutlined', about: 'On/off setting', edited: true, valued: 'yesno',
    props: [
      { ...LABEL, start: 'Switch' },
      { key: 'data', kind: 'data', of: ['yesno'], name: 'Variable' },
      { key: 'note', kind: 'text', name: 'Helper text' },
    ],
  },
  {
    type: 'choice', group: 'press', name: 'Select', icon: 'ArrowDropDownCircleOutlined', about: 'One of several options', edited: true, valued: 'text',
    props: [
      LABEL,
      { key: 'options', kind: 'options', name: 'Options', start: ['One', 'Two', 'Three'], when: (props) => !props.from },
      { key: 'data', kind: 'data', of: ['text', 'number'], name: 'Variable' },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('menu', 'Dropdown'), word('buttons', 'Horizontal'), word('list', 'Vertical')], start: 'menu' },
      { key: 'from', kind: 'list', name: 'Options from list', help: 'Replaces the entries above', more: true },
    ],
  },
  {
    type: 'date', group: 'press', name: 'Date', icon: 'EventOutlined', about: 'Date picker', edited: true, valued: 'date',
    props: [LABEL, { key: 'data', kind: 'data', of: ['date', 'text'], name: 'Variable' }],
  },

  // ---- Arrange
  {
    type: 'row', group: 'arrange', name: 'Row', icon: 'ViewWeekOutlined', about: 'Side-by-side components', holds: true, wide: true,
    props: [
      { ...ALIGN, options: [...ALIGN.options, word('between', 'Justified')] },
      GAP,
      { key: 'wrap', kind: 'yesno', name: 'Wrap', start: true, more: true },
    ],
  },
  {
    type: 'column', group: 'arrange', name: 'Column', icon: 'ViewAgendaOutlined', about: 'Stacked components', holds: true,
    props: [{ ...ALIGN, options: [word('fill', 'Full width'), ...ALIGN.options], start: 'fill' }, { ...GAP, start: 'small' }],
  },
  {
    type: 'card', group: 'arrange', name: 'Card', icon: 'Crop169Outlined', about: 'Groups related components', holds: true, pressed: true, wide: true,
    props: [
      { key: 'look', kind: 'choice', name: 'Style', options: [word('outlined', 'Outlined'), word('filled', 'Filled'), word('plain', 'Plain')], start: 'outlined' },
      OPENS,
      GAP,
    ],
  },
  {
    type: 'grid', group: 'arrange', name: 'Grid', icon: 'GridViewOutlined', about: 'Components in responsive columns', holds: true, wide: true,
    props: [{ key: 'cells', kind: 'choice', name: 'Column width', options: [word('small', 'Small'), word('medium', 'Medium'), word('large', 'Large')], start: 'medium' }, GAP],
  },
  {
    type: 'list', group: 'arrange', name: 'List', icon: 'FormatListBulletedOutlined', about: 'Repeats its components for each item', holds: true, pressed: 'When item is pressed', repeats: true, wide: true,
    props: [
      { key: 'items', kind: 'list', name: 'Items' },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('lines', 'Dividers'), word('cards', 'Cards'), word('plain', 'Plain')], start: 'lines' },
      { key: 'empty', kind: 'text', name: 'Empty text', start: 'No items', was: ['Nothing here yet', 'まだ何もありません', '这里还什么都没有', '這裡還沒有內容'] },
      OPENS,
      { key: 'only', kind: 'yesSum', name: 'Filter', help: 'e.g. not done, contains(title, search)', more: true },
      { key: 'sortBy', kind: 'field', in: 'items', name: 'Sort by', more: true },
      { key: 'down', kind: 'yesno', name: 'Descending', help: 'Last or highest first', more: true },
      { key: 'most', kind: 'number', name: 'Limit', min: 0, max: 1000, more: true },
    ],
  },
  {
    type: 'board', group: 'arrange', name: 'Board', icon: 'ViewKanbanOutlined', about: 'Draggable cards in columns', holds: true, pressed: 'When card is pressed', moved: true, repeats: true, wide: true, large: true,
    props: [
      { key: 'items', kind: 'list', of: ['records'], name: 'Records', help: 'One card per record' },
      { key: 'field', kind: 'field', in: 'items', of: ['text'], name: 'Group by', help: "Stores the card's column name" },
      { key: 'columns', kind: 'options', name: 'Columns', add: 'Add column', start: ['To do', 'Doing', 'Done'], when: (props) => !props.from },
      OPENS,
      { key: 'look', kind: 'choice', name: 'Column layout', options: [word('side', 'Horizontal'), word('under', 'Vertical')], start: 'side' },
      { key: 'empty', kind: 'text', name: 'Empty column text', start: 'No cards', was: ['Nothing here', 'ありません', '这里没有内容', '這裡沒有內容'] },
      { key: 'from', kind: 'list', name: 'Columns from list', help: 'Replaces the entries above', more: true },
      { key: 'only', kind: 'yesSum', name: 'Filter', help: 'e.g. not done, contains(title, search)', more: true },
      { key: 'menu', kind: 'yesno', name: 'Show move button', start: true, help: 'Moves cards without dragging', more: true },
    ],
  },
  {
    type: 'tabs', group: 'arrange', name: 'Tabs', icon: 'TabOutlined', about: 'Pages to switch between', holds: true, only: ['tab'], edited: 'When tab changes', valued: 'text', wide: true, large: true,
    starts: [{ type: 'tab', props: { text: 'First' } }, { type: 'tab', props: { text: 'Second' } }],
    props: [
      { key: 'look', kind: 'choice', name: 'Style', options: [word('line', 'Underline'), word('buttons', 'Buttons')], start: 'line' },
      { key: 'data', kind: 'data', of: ['text'], name: 'Variable', help: 'If empty, the first tab opens.', optional: true, more: true },
    ],
  },
  {
    type: 'tab', group: 'arrange', name: 'Tab', icon: 'TabOutlined', about: 'One page of the tabs', holds: true, inside: 'tabs', tiles: [], does: ['open'], large: true,
    props: [{ key: 'text', kind: 'text', name: 'Text', start: 'Tab' }, { key: 'icon', kind: 'icon', name: 'Icon' }, GAP],
  },
  {
    type: 'notes', group: 'arrange', name: 'Notes', icon: 'StickyNote2Outlined', about: "User's notes, opened on press", pressed: true, needs: ['notes.read', 'events'], wide: true,
    props: [
      { key: 'label', kind: 'label', name: 'Note label' },
      { key: 'nested', kind: 'yesno', name: 'Include nested labels', when: (props) => !!props.label },
      { key: 'query', kind: 'text', raw: true, name: 'Search text', help: 'Can contain variables, e.g. {search}' },
      { key: 'most', kind: 'number', name: 'Limit', start: 10, min: 1, max: 100 },
      { key: 'look', kind: 'choice', name: 'Style', options: [word('cards', 'Cards'), word('lines', 'Dividers')], start: 'cards' },
      { key: 'excerpt', kind: 'yesno', name: 'Show excerpt', start: true },
      { key: 'empty', kind: 'text', name: 'Empty text', start: 'No notes' },
    ],
  },
  { type: 'area', group: 'arrange', name: 'Canvas', icon: 'HighlightAltOutlined', about: "Area drawn by code: part('name').node", props: [] },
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
  { kind: 'yesno', name: 'Yes/No', icon: 'CheckBoxOutlined', start: false },
  { kind: 'date', name: 'Date', icon: 'EventOutlined', start: '' },
  { kind: 'list', name: 'List', icon: 'FormatListBulletedOutlined', start: [], about: 'Numbers or text' },
  { kind: 'records', name: 'Records', icon: 'TableRowsOutlined', start: [], about: 'List with fields, e.g. title and number' },
];
/** Where data is kept. */
export const KEEPS = [
  { keep: 'person', name: 'Per user', about: 'Synced across devices' },
  { keep: 'block', name: 'Per note', about: 'Visible to all readers of the note' },
  { keep: 'open', name: 'Temporary', about: 'Cleared when the module closes' },
];
/** Where a module can show. id: what its files and the code call it; type: the same in module.json. */
export const PLACES = [
  { id: 'page', type: 'page', name: 'Page', icon: 'WebAssetOutlined', about: 'Opens from the app menu', width: 390 },
  { id: 'block', type: 'codeblock', name: 'Note block', icon: 'ViewDayOutlined', about: 'In the note text, from the Insert menu', width: 360 },
  { id: 'panel', type: 'panel', name: 'Side panel', icon: 'VerticalSplitOutlined', about: 'Opens beside the note, from its menu', width: 360 },
  { id: 'action', type: 'note_action', name: 'Note menu', icon: 'TouchAppOutlined', about: 'Runs an action on the note', width: 360 },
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
