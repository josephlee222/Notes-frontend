// What others call the same thing. AI apps know many libraries, and now and then a name of one of those comes instead of ours: it is clear what is meant.
import { CATALOGUE, KEEPS, KINDS, PLACES, TILES } from '../model/catalogue.js';

/** A name without what differs between ways of writing: 'text-field', 'TextField' and 'Text field' are one. */
export const plain = (name) => String(name ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const table = (lines) => new Map(Object.entries(lines).flatMap(([to, from]) => from.split(' ').map((one) => [one, to])));

/** our part: theirs */
export const PARTS = table({
  textField: 'input textinput textbox textarea edittext', numberField: 'stepper counter numberinput spinner', switch: 'toggle', checkbox: 'check todo tickbox', choice: 'select dropdown radio radiogroup picker segmented segmentedbuttons chips', date: 'datepicker dateinput',
  slider: 'range', rating: 'stars', button: 'btn', iconButton: 'fab', picture: 'image img', progress: 'progressbar progressring progresscircle circularprogress linearprogress gauge meter', text: 'label paragraph caption typography span', heading: 'title header h1 h2 h3',
  chart: 'graph barchart sparkline', divider: 'separator hr line', row: 'hstack horizontal', column: 'stack vstack container group section view box vertical', list: 'listview repeat repeater', board: 'kanban', timer: 'countdown stopwatch', photo: 'upload imageupload camera', area: 'canvas freearea', calendar: 'monthcalendar', notes: 'notelist noteslist',
});
/** our property: theirs. Only where a part has the one and not the other. */
export const PROPS = {
  text: ['label', 'title', 'value', 'content', 'caption'], label: ['text', 'title', 'caption'], words: ['alt', 'label', 'description'], hint: ['placeholder'], note: ['description', 'help', 'hint', 'helpertext', 'subtitle'],
  data: ['value', 'bind', 'model', 'field', 'state', 'key'], value: ['data', 'progress'], most: ['max', 'limit', 'total', 'outof', 'count'], items: ['data', 'source', 'list', 'from'], values: ['data', 'items', 'source', 'list'], marks: ['items', 'dates', 'events'],
  options: ['choices', 'items', 'values'], columns: ['options', 'lists', 'lanes'], look: ['variant', 'style', 'kind', 'appearance'], from: ['src', 'url', 'source', 'image', 'minutes', 'duration'], opens: ['goto', 'to', 'screen', 'link', 'href', 'navigate', 'open'],
  showWhen: ['visible', 'visiblewhen', 'if', 'when', 'show', 'showif', 'condition'], only: ['filter', 'where'], sortBy: ['sort', 'orderby', 'order'], down: ['reverse', 'desc', 'descending'], lines: ['rows', 'minrows'], empty: ['emptytext', 'whenempty', 'placeholder'], wide: ['fullwidth', 'block'],
  grow: ['flex', 'fill', 'expand'], align: ['justify', 'alignment'], danger: ['destructive'], strike: ['strikethrough'], nameField: ['labelfield', 'namefield'], unit: ['suffix'], query: ['search'], cells: ['size'], min: ['minimum'], max: ['maximum'],
};
/** what may be chosen: theirs. The first one that is there counts. */
export const CHOICES = {
  start: ['left', 'begin', 'flexstart'], center: ['centre', 'middle'], end: ['right', 'flexend'], between: ['spacebetween', 'apart'], fill: ['stretch', 'full'], filled: ['primary', 'contained', 'solid'], tonal: ['secondary'], outlined: ['outline', 'border', 'bordered', 'card'], text: ['ghost', 'plain', 'link', 'flat'],
  plain: ['text', 'ghost', 'flat', 'none'], ring: ['circle', 'circular', 'round'], bar: ['linear', 'line'], bars: ['bar'], line: ['area'], pie: ['donut', 'doughnut'], quiet: ['muted', 'secondary', 'subtle', 'caption', 'light'], strong: ['bold'], huge: ['display', 'large', 'big'], big: ['large', 'huge', 'h1'],
  large: ['big', 'huge', 'wide'], medium: ['normal', 'default', 'h2'], small: ['tiny', 'compact', 'h3', 'caption'], menu: ['dropdown', 'select'], buttons: ['segmented', 'chips', 'row'], list: ['radio', 'column'], lines: ['rows', 'line', 'dividers', 'list'], cards: ['card'], side: ['beside', 'row', 'horizontal'], under: ['below', 'column', 'vertical'],
};
const DATA = table({ yesno: 'boolean bool flag', text: 'string str', number: 'int integer float', list: 'array strings numbers', records: 'objects object things items table', date: 'day' });
const KEPT = table({ person: 'user saved forever storage always account', block: 'note inthenote', open: 'session memory temporary never none no false' });
const SHOWN = table({ page: 'app main', block: 'inline embed', panel: 'side sidebar sidepanel', action: 'menu noteaction' });

/** Icons that AI apps like and that aren't among ours, which one says the same. */
export const ICONS = {
  Style: 'Layers', Widgets: 'Category', Opacity: 'WaterDrop', Clear: 'Close', Whatshot: 'LocalFireDepartment', Nature: 'Park', CompareArrows: 'SwapHoriz', SwapCalls: 'SwapHoriz', CallSplit: 'AccountTree', Toys: 'SmartToy', Terrain: 'Landscape', Title: 'Abc', TextFields: 'Abc', Spellcheck: 'Abc', TrackChanges: 'MyLocation', GpsFixed: 'MyLocation', Adjust: 'MyLocation',
  Assessment: 'BarChart', StackedLineChart: 'ShowChart', Score: 'Leaderboard', Grade: 'Star', Liquor: 'WineBar', SportsBar: 'LocalBar', SetMeal: 'Restaurant', NavigateNext: 'ChevronRight', NavigateBefore: 'ChevronLeft', AccessTime: 'Schedule', AvTimer: 'Timer', LocalMall: 'ShoppingBag', LocalGroceryStore: 'ShoppingCart', LocalLibrary: 'MenuBook', LibraryBooks: 'MenuBook',
  CalendarToday: 'Today', DateRange: 'CalendarMonth', People: 'Group', FlashOn: 'Bolt', Filter1: 'Numbers', Unarchive: 'Archive', MoveToInbox: 'Inbox', AllInbox: 'Inbox', AddTask: 'TaskAlt', FactCheck: 'Checklist', DoneAll: 'TaskAlt', PlaylistAdd: 'PlaylistAddCheck', Camera: 'PhotoCamera', AddAPhoto: 'PhotoCamera', ViewAgenda: 'TableRows', ViewWeek: 'ViewKanban', ViewList: 'List', Accessibility: 'AccessibilityNew',
  Place: 'LocationOn', Dns: 'Storage', Agriculture: 'Grass', Compost: 'Recycling', Eco: 'EnergySavingsLeaf', BabyChangingStation: 'ChildCare', Crib: 'ChildCare', LockClock: 'Lock', AddAlert: 'NotificationsActive', NoteAdd: 'NoteAlt', EventNote: 'Event', VerifiedUser: 'Shield', Security: 'Shield', EvStation: 'ElectricCar', SolarPower: 'WbSunny', AddCircle: 'AddCircleOutline', FilterList: 'FilterAlt',
  ShoppingBasket: 'ShoppingCart', Flip: 'Autorenew', FlipCameraAndroid: 'Autorenew', FlipCameraIos: 'Autorenew', Cached: 'Autorenew', Loop: 'Autorenew', Compare: 'SwapHoriz', Restore: 'History', House: 'Home', ModeEdit: 'Edit', RemoveRedEye: 'Visibility', KeyboardArrowDown: 'ExpandMore', KeyboardArrowUp: 'ExpandLess', RadioButtonUnchecked: 'Circle', EmojiObjects: 'Lightbulb', EmojiFoodBeverage: 'LocalCafe',
  ImportContacts: 'MenuBook', LibraryAdd: 'Add', PostAdd: 'NoteAlt', FileCopy: 'ContentCopy', FormatPaint: 'Brush', Launch: 'OpenInNew', HealthAndSafety: 'MedicalServices', MonetizationOn: 'AttachMoney', Redeem: 'CardGiftcard', Height: 'Straighten', Timelapse: 'HourglassEmpty',
};

const kindsOf = (all, id) => new Map(all.map((one) => [plain(one[id]), one[id]]));
const [KIND, KEEP, PLACE] = [kindsOf(KINDS, 'kind'), kindsOf(KEEPS, 'keep'), new Map(PLACES.flatMap(({ id, type }) => [[plain(id), id], [plain(type), id]]))];
/** What is meant by these, or undefined. */
export const dataKind = (name) => KIND.get(plain(name)) || DATA.get(plain(name));
export const keepNamed = (name) => KEEP.get(plain(name)) || KEPT.get(plain(name));
export const placeNamed = (name) => PLACE.get(plain(name)) || SHOWN.get(plain(name));

/** The part that is meant: { type, look? }, or undefined. "Line chart" is a chart that looks like a line. */
export function partNamed(name) {
  const word = plain(name);
  const own = CATALOGUE.find(({ type }) => plain(type) === word);
  if (own) return { type: own.type };
  const tile = TILES.find((one) => plain(one.name) === word || (one.props.look && plain(one.props.look + one.type) === word));
  if (tile) return { type: tile.type, ...(tile.props.look && { look: tile.props.look }) };
  return PARTS.has(word) ? { type: PARTS.get(word) } : undefined;
}
/** The property that is meant by a name that the part doesn't have: one of `known` that isn't set. */
export const propNamed = (name, known, isSet) => {
  const word = plain(name);
  return known.find(({ key }) => plain(key) === word) || known.find(({ key }) => PROPS[key]?.includes(word) && !isSet(key));
};
/** One of the options of a choice: by its value, by what it is called for people, or by another word for it. */
export const choiceNamed = (value, options) => {
  const word = plain(value);
  const by = (fits) => options.find(fits)?.value;
  return by((o) => plain(o.value) === word) ?? by((o) => plain(o.name) === word) ?? by((o) => CHOICES[o.value]?.includes(word));
};
