// The functions that sums in texts, blocks and code all have (made/functions.js). tries: [code, what comes out], which a test works out. sums: whether sums in the layout
// know it, too (the test compares that with FUNCTIONS).
import { need, p } from './tools.js';

const V = (name = 'value', text = 'Number') => need(name, 'number', text);
const T = (text = 'Text') => need('text', 'text', text);
const L = need('list', 'list', 'List. A missing value counts as an empty list.');
const FIELD = p('field', 'text', 'Field name, for a list of records');
const D = (text = 'Date such as `2026-12-30`') => need('day', 'date', text);
const fn = (id, group, args, text, params, tries, more) => ({ id, kind: 'command', group, code: `${id}(${args})`, text, params, tries, ...more });

const NUMBERS = 'Numbers';
const TEXTS = 'Text';
const LISTS = 'Lists';
const DAYS = 'Dates and time';

export default [
  // ---- Numbers
  fn('round', NUMBERS, 'value, digits', 'Rounds a number.', [V(), p('digits', 'number', 'Number of decimal places', '0')], [['round(2.345, 1)', 2.3], ['round(7.5)', 8]], { find: 'decimal digits', see: ['floor', 'ceil', 'num'] }),
  fn('floor', NUMBERS, 'value', 'Rounds down to a whole number.', [V()], [['floor(2.9)', 2]], { find: 'round down integer below', see: ['round', 'ceil'] }),
  fn('ceil', NUMBERS, 'value', 'Rounds up to a whole number.', [V()], [['ceil(2.1)', 3]], { find: 'round up integer above', see: ['round', 'floor'] }),
  fn('abs', NUMBERS, 'value', 'Returns the absolute value of a number.', [V()], [['abs(-5)', 5]], { find: 'absolute positive distance minus' }),
  fn('min', NUMBERS, '…values', 'Returns the smallest of several numbers or a list.', [need('…values', 'numbers or list', 'Values to compare')], [['min(3, 8, 5)', 3]], { find: 'smallest lowest least', see: ['max', 'clamp'] }),
  fn('max', NUMBERS, '…values', 'Returns the largest of several numbers or a list.', [need('…values', 'numbers or list', 'Values to compare')], [['max(3, 8, 5)', 8], ['max(0, 2 - 5)', 0]], { find: 'biggest highest most', see: ['min', 'clamp'] }),
  fn('clamp', NUMBERS, 'value, low, high', 'Limits a number to a range.', [V(), need('low', 'number', 'Minimum'), need('high', 'number', 'Maximum')], [['clamp(12, 0, 10)', 10], ['clamp(4, 0, 10)', 4]], { find: 'limit range between keep', see: ['min', 'max'] }),
  fn('random', NUMBERS, 'from, to', 'Returns a random whole number, limits included.', [p('from', 'number', 'Minimum', '1'), p('to', 'number', 'Maximum', '6')], null, { onlyCode: true, example: "when.pressed('dice', () => {\n  data.dice = random(1, 6);\n});", find: 'dice chance lottery', see: ['pick', 'shuffle'] }),
  fn('number', NUMBERS, 'value', "Converts text to a number, or to 0 if it isn't one.", [need('value', 'any', 'Text such as `12` or `2,5`')], [["number('12')", 12], ["number('2,5')", 2.5], ["number('many')", 0]], { find: 'parse convert integer float read' }),
  fn('num', NUMBERS, 'value, options', "Formats a number for the user's language.", [V(), p('options', 'object', 'Options of `Intl.NumberFormat`. Code only')], [['num(12345.6)', '12,345.6']], { find: 'format thousands comma decimals money currency price euro dollar', see: ['percent', 'amount', 'textOf'] }),
  fn('percent', NUMBERS, 'share', 'Formats a fraction as a percentage.', [need('share', 'number', 'Fraction from 0 to 1')], [['percent(0.93)', '93%'], ['percent(5 / 8)', '63%']], { find: 'percentage part ratio', see: ['num'] }),
  fn('amount', NUMBERS, 'value, unit, options', "Formats a number with a unit in the user's language.", [V(), need('unit', 'text', 'Unit name in English: `minute`, `hour`, `day`, `kilometer`, `kilogram`, `liter`, `celsius`…'), p('options', 'object', 'Options of `Intl.NumberFormat`. Code only')], [["amount(3, 'day')", '3 days'], ["amount(12, 'kilometer')", '12 km']], { find: 'unit measure km kg minutes hours', see: ['num'] }),

  // ---- Texts
  fn('upper', TEXTS, 'text', 'Converts text to uppercase.', [T()], [["upper('Notes')", 'NOTES']], { find: 'uppercase capital capitals' , see: ['lower'] }),
  fn('lower', TEXTS, 'text', 'Converts text to lowercase.', [T()], [["lower('Notes')", 'notes']], { find: 'lowercase small letters', see: ['upper'] }),
  fn('trim', TEXTS, 'text', 'Removes spaces at both ends of a text.', [T()], [["trim('  Ken ')", 'Ken']], { find: 'spaces strip clean' }),
  fn('length', TEXTS, 'value', 'Returns the number of characters or list items.', [need('value', 'text or list', 'Value to count')], [["length('Notes')", 5], ["length('😀')", 1]], { find: 'count letters characters size', see: ['words', 'count'] }),
  fn('words', TEXTS, 'text', 'Returns the number of words, also in Japanese and Chinese.', [T()], [["words('One more glass')", 3]], { find: 'count word wordcount', see: ['length'] }),
  fn('letters', TEXTS, 'text, from, to', 'Returns characters of a text by position, starting at 1.', [T(), p('from', 'number', 'Position of the first character', '1'), p('to', 'number', 'Position of the last character. If omitted, returns one character.', 'from')], [["letters('Notes', 1, 3)", 'Not'], ["letters('Notes', 5)", 's']], { find: 'substring slice part cut first' }),
  fn('replace', TEXTS, 'text, from, to', 'Replaces every occurrence of a text.', [T(), need('from', 'text', 'Text to find'), need('to', 'text', 'Replacement text')], [["replace('a-b-c', '-', ' ')", 'a b c']], { find: 'substitute change swap' }),
  fn('split', TEXTS, 'text, by', 'Splits text into a list. Empty parts are removed.', [T(), p('by', 'text', 'Separator. Default: line break', "'\\n'")], [["split('red, blue', ',')", ['red', 'blue']]], { find: 'cut list lines comma separate', see: ['join'] }),
  fn('join', TEXTS, 'list, by', 'Joins a list into one text.', [L, p('by', 'text', 'Separator. Default: the comma of the language')], [["join(['red', 'blue'])", 'red, blue'], ["join(['a', 'b'], ' + ')", 'a + b']], { find: 'combine concat list text', see: ['split'] }),
  fn('contains', TEXTS, 'where, what', 'Returns whether a text or list contains a value.', [need('where', 'text or list', 'Text or list to search. In text, case is ignored.'), need('what', 'text', 'Value to find. Every text contains the empty text.')], [["contains('Snow Country', 'snow')", true], ["contains(['a', 'b'], 'c')", false]], { find: 'includes has search filter find thing', see: ['where'], body: ['To add a search in the layout, set "Filter" of a list to `contains(title, search)`.'] }),
  fn('plural', TEXTS, 'count, one, several', 'Returns the singular or plural form for a number.', [V('count', 'Count'), need('one', 'text', 'Singular form'), need('several', 'text', 'Plural form')], [["plural(1, 'glass', 'glasses')", 'glass'], ["plural(3, 'glass', 'glasses')", 'glasses']], { find: 'singular word many', see: ['tn'] }),
  fn('empty', TEXTS, 'value', 'Returns whether a value is empty: no value, empty text or an empty list.', [need('value', 'any', "Value to check. The number 0 isn't empty.")], [["empty('')", true], ['empty([1, 2])', false]], { find: 'blank nothing missing null', see: ['length'] }),

  // ---- Lists
  fn('count', LISTS, 'list, field, value', 'Returns the number of items in a list, or of those with a matching field.', [L, FIELD, p('value', 'any', 'Field value to match. If omitted, matches all values except empty, 0 and no.')], [["count(['a', 'b', 'c'])", 3], ["count([{ done: true }, { done: false }], 'done')", 1]], { find: 'number of how many length size things', see: ['where', 'sum', 'length'] }),
  fn('sum', LISTS, 'list, field', 'Returns the sum of the numbers in a list.', [L, FIELD], [['sum([2, 3, 4])', 9], ["sum([{ pages: 10 }, { pages: 5 }], 'pages')", 15]], { find: 'total add plus together', see: ['average', 'count'] }),
  fn('average', LISTS, 'list, field', 'Returns the average of the numbers in a list, or 0 if it is empty.', [L, FIELD], [['average([2, 4, 6])', 4]], { find: 'mean middle', see: ['sum'] }),
  fn('first', LISTS, 'list', 'Returns the first item of a list.', [L], [["first(['a', 'b'])", 'a']], { find: 'start begin top thing', see: ['last'] }),
  fn('last', LISTS, 'list', 'Returns the last item of a list.', [L], [["last(['a', 'b'])", 'b']], { find: 'end newest latest thing', see: ['first', 'lastOf'] }),
  fn('lastOf', LISTS, 'list, many', 'Returns the last items of a list.', [L, need('many', 'number', 'Count')], [['lastOf([5, 6, 7, 8], 2)', [7, 8]]], { find: 'tail recent week newest', see: ['last', 'lastDays'] }),
  fn('sorted', LISTS, 'list, field, down', 'Returns a sorted copy of a list.', [L, FIELD, p('down', 'yes/no', 'Descending order: largest or latest first', 'false')], [['sorted([3, 1, 2])', [1, 2, 3]], ["sorted([{ title: 'Momo' }, { title: 'Emil' }], 'title')", [{ title: 'Emil' }, { title: 'Momo' }]]], { body: ['Latest first: `sorted(data.books, \'due\', true)`. In the layout, use "Sort by" and "Descending".'], find: 'sort order alphabet arrange latest first newest', see: ['where', 'compareText'] }),
  fn('where', LISTS, 'list, field, value', 'Returns the records with a matching field value.', [L, need('field', 'text', 'Field name'), p('value', 'any', 'Field value to match. If omitted, matches all values except empty, 0 and no.')], [["where([{ title: 'Momo', done: true }, { title: 'Emil', done: false }], 'done')", [{ title: 'Momo', done: true }]]], { body: ["In code: `where(data.books, 'done', true)`. In text: `{count(where(books, 'done', true))}`. For several fields, in code: `data.books.filter((book) => book.done && book.pages > 100)`."], find: 'filter select only those things', see: ['find', 'count', 'sorted'] }),
  fn('find', LISTS, 'list, field, value', 'Returns the first record with a matching field value.', [L, need('field', 'text', 'Field name'), p('value', 'any', 'Field value to match')], [["find([{ id: 'a', title: 'Momo' }, { id: 'b', title: 'Emil' }], 'id', 'b')", { id: 'b', title: 'Emil' }]], { body: ["Returns the original record, not a copy: `find(data.books, 'id', id).done = true` changes the book in the list. Empty if no record matches, so check the result first."], find: 'search look up get by id thing', see: ['where'] }),
  fn('upTo', LISTS, 'many', 'Returns a list of the numbers from 1 to the given number.', [need('many', 'number', 'Last number. Maximum: 10,000')], [['upTo(4)', [1, 2, 3, 4]]], { find: 'range numbers repeat loop' }),
  fn('pick', LISTS, 'list', 'Returns a random item of a list.', [L], null, { onlyCode: true, example: "when.pressed('ask', () => {\n  data.question = pick(data.questions);\n});", find: 'random choose any one chance', see: ['random', 'shuffle'] }),
  fn('shuffle', LISTS, 'list', 'Returns a shuffled copy of a list.', [L], null, { onlyCode: true, example: "when.pressed('mix', () => {\n  data.cards = shuffle(data.cards);\n});", find: 'random mix order', see: ['pick'] }),

  // ---- Days and time
  {
    id: 'days', kind: 'topic', group: DAYS, title: 'Date format', code: '', find: 'date format iso year month day string compare before after days written',
    text: 'Dates are text in the format `2026-12-30` (year, month, day), the same in every time zone.',
    body: [
      { list: [
        'Dates can be compared like numbers: `data.due < today()` is true if the date has passed.',
        "Lists of records can be sorted by date: `sorted(data.books, 'due')`.",
        'Use `letters(day, 1, 4)` for the year, `letters(day, 6, 7)` for the month and `letters(day, 9, 10)` for the day.',
        'A missing date is an empty text.',
      ] },
      'Display dates with `dayText()` or `dateText()`. In `{…}`, they are formatted automatically.',
      'Timestamps include the time: a number from `now()`, or text in notes, such as `2026-12-30T08:15:00Z`. `timeText()`, `momentText()` and `relativeText()` accept both.',
    ],
    see: ['today', 'addDays', 'dayText', 'data-kinds'],
  },
  fn('today', DAYS, 'options', "Returns today's date, such as `2026-12-30`.", [p('options', 'object', '`{ endsAt: 4 }` ends the day at 4 a.m. instead of midnight. Code only')], [['today()', null]], { find: 'date now day current', see: ['now', 'addDays', 'dayText'] }),
  fn('now', DAYS, '', 'Returns the current timestamp, to store or to format with the functions below.', [], [['now()', null], ['timeText(now())', null]], { find: 'time timestamp current moment clock', see: ['today', 'timeText', 'momentText'] }),
  fn('hour', DAYS, '', 'Returns the current hour, from 0 to 23.', [], [['hour()', null]], { find: 'time clock morning evening', see: ['now'] }),
  fn('addDays', DAYS, 'day, many', 'Returns the date a number of days later, or earlier if negative.', [D(), need('many', 'number', 'Number of days')], [["addDays('2026-12-30', 3)", '2027-01-02'], ["addDays('2026-03-01', -1)", '2026-02-28']], { find: 'date plus later tomorrow next week', see: ['daysBetween', 'today'] }),
  fn('daysBetween', DAYS, 'from, to', 'Returns the number of days between two dates.', [need('from', 'date', 'Start date'), need('to', 'date', 'End date. If it is before the start date, the result is negative.')], [["daysBetween('2026-12-24', '2026-12-31')", 7]], { find: 'difference until since countdown', see: ['addDays'] }),
  fn('weekday', DAYS, 'day, size', 'Returns the name of the weekday.', [p('day', 'date', 'Date', 'today()'), p('size', 'text', '`long`, `short` or `narrow`', "'long'")], [["weekday('2026-12-30')", 'Wednesday'], ["weekday('2026-12-30', 'short')", 'Wed']], { find: 'monday sunday name week', see: ['weekdayNumber'] }),
  fn('weekdayNumber', DAYS, 'day', 'Returns the number of the weekday, from 1 (Monday) to 7 (Sunday).', [p('day', 'date', 'Date', 'today()')], [["weekdayNumber('2026-12-30')", 3]], { find: 'monday sunday weekend week', see: ['weekday'] }),
  fn('lastDays', DAYS, 'many', 'Returns a list of the most recent dates, ending with today.', [p('many', 'number', 'Count', '7')], [['lastDays(3)', null]], { find: 'week history chart recent', see: ['lastOf', 'addDays'] }),
  fn('dayOf', DAYS, 'date', 'Converts a JavaScript `Date` to a date as text.', [need('date', 'Date object', 'Value to convert')], [['dayOf(new Date(2026, 11, 30))', '2026-12-30']], { onlyCode: true, find: 'convert date object', see: ['dateOf', 'today'] }),
  fn('dayText', DAYS, 'day', 'Formats a date in short form: Today, Tomorrow, Wed, 30 Dec.', [D()], [['dayText(today())', 'Today'], ['dayText(addDays(today(), 1))', 'Tomorrow']], { find: 'format friendly date', see: ['dateText', 'momentText'] }),
  fn('dateText', DAYS, 'day, options', "Formats a date or timestamp in full, in the order used in the user's region.", [need('day', 'date or timestamp', 'Date, `now()`, a `Date` or a timestamp such as `note.updated_at`'), p('options', 'object', "Options of `Intl.DateTimeFormat`, such as `{ month: 'long', year: 'numeric' }`. Code only")], [["dateText('2026-12-30')", '30 Dec 2026']], { find: 'format date write moment', see: ['dayText', 'timeText'] }),
  fn('timeText', DAYS, 'moment', 'Formats the time, such as 14:30 or 2:30 PM.', [need('moment', 'timestamp', '`now()`, a `Date` or a timestamp such as `note.updated_at`')], [['timeText(now())', null]], { find: 'clock hour minute format', see: ['now', 'momentText'] }),
  fn('momentText', DAYS, 'moment', 'Formats a timestamp in short form: Today 14:30, or on other days the date, as in `dayText()`.', [need('moment', 'timestamp', '`now()`, a `Date` or a timestamp such as `note.updated_at`')], [['momentText(now())', null]], { find: 'when last changed format moment', see: ['relativeText', 'timeText'] }),
  fn('relativeText', DAYS, 'moment', 'Formats a timestamp relative to now: in 10 minutes, yesterday, 3 days ago.', [need('moment', 'timestamp', 'Date, `now()`, a `Date` or a timestamp such as `note.updated_at`')], [['relativeText(addDays(today(), -3))', '3 days ago']], { find: 'ago since until format moment', see: ['momentText'] }),
  { id: 'if', kind: 'field', group: 'Formulas only', onlySums: true, code: 'if(test, yes, no)', text: 'Returns one of two values by condition. In code, use `test ? yes : no`.', params: [need('test', 'yes/no', 'Condition. 0, an empty text and an empty list count as no.'), need('yes', 'any', 'Value if true'), need('no', 'any', 'Value if false')], tries: [["if(5 > 3, 'more', 'less')", 'more']], find: 'condition either or ternary sum another', see: ['sums-in-texts'] },
  {
    id: 'FUNCTIONS', kind: 'value', group: 'Code only', code: 'FUNCTIONS', find: 'all functions table object by name sums', text: 'All formula functions, by name. For modules that evaluate formulas themselves.',
    example: "when.pressed('work', () => {\n  const name = 'sum';\n  toast(textOf(FUNCTIONS[name](data.week)));\n});", see: ['sums-in-texts'],
  },
];
