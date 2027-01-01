// The functions that sums in texts, blocks and code all have (made/functions.js). tries: [code, what comes out], which a test works out. sums: whether sums in the layout
// know it, too (the test compares that with FUNCTIONS).
import { need, p } from './tools.js';

const V = (name = 'value', text = 'The number.') => need(name, 'number', text);
const T = (text = 'The text.') => need('text', 'text', text);
const L = need('list', 'list', 'The list. Nothing counts as an empty one.');
const FIELD = p('field', 'text', 'For a list of things: the name of the field that counts.');
const D = (text = 'A day such as `2026-12-30`.') => need('day', 'day', text);
const fn = (id, group, args, text, params, tries, more) => ({ id, kind: 'command', group, code: `${id}(${args})`, text, params, tries, ...more });

const NUMBERS = 'Numbers';
const TEXTS = 'Texts';
const LISTS = 'Lists';
const DAYS = 'Days and time';

export default [
  // ---- Numbers
  fn('round', NUMBERS, 'value, digits', 'Rounds a number.', [V(), p('digits', 'number', 'How many digits stay after the point.', '0')], [['round(2.345, 1)', 2.3], ['round(7.5)', 8]], { find: 'decimal digits', see: ['floor', 'ceil', 'num'] }),
  fn('floor', NUMBERS, 'value', 'The whole number below.', [V()], [['floor(2.9)', 2]], { find: 'round down integer', see: ['round', 'ceil'] }),
  fn('ceil', NUMBERS, 'value', 'The whole number above.', [V()], [['ceil(2.1)', 3]], { find: 'round up integer', see: ['round', 'floor'] }),
  fn('abs', NUMBERS, 'value', 'The number without its minus.', [V()], [['abs(-5)', 5]], { find: 'absolute positive distance' }),
  fn('min', NUMBERS, '…values', 'The smallest of several numbers, or of a list.', [need('…values', 'numbers or a list', 'What to compare.')], [['min(3, 8, 5)', 3]], { find: 'smallest lowest least', see: ['max', 'clamp'] }),
  fn('max', NUMBERS, '…values', 'The biggest of several numbers, or of a list.', [need('…values', 'numbers or a list', 'What to compare.')], [['max(3, 8, 5)', 8], ['max(0, 2 - 5)', 0]], { find: 'biggest highest most', see: ['min', 'clamp'] }),
  fn('clamp', NUMBERS, 'value, low, high', 'Keeps a number between two others.', [V(), need('low', 'number', 'Not less than this.'), need('high', 'number', 'Not more than this.')], [['clamp(12, 0, 10)', 10], ['clamp(4, 0, 10)', 4]], { find: 'limit range between', see: ['min', 'max'] }),
  fn('random', NUMBERS, 'from, to', 'A whole number by chance, both ends included.', [p('from', 'number', 'The smallest.', '1'), p('to', 'number', 'The biggest.', '6')], null, { onlyCode: true, example: "when.pressed('dice', () => {\n  data.dice = random(1, 6);\n});", find: 'dice chance lottery', see: ['pick', 'shuffle'] }),
  fn('number', NUMBERS, 'value', 'What a text says as a number, and 0 when it says none.', [need('value', 'any value', 'A text such as `12` or `2,5`.')], [["number('12')", 12], ["number('2,5')", 2.5], ["number('many')", 0]], { find: 'parse convert integer float' }),
  fn('num', NUMBERS, 'value, options', 'A number the way the language writes it.', [V(), p('options', 'object', 'Those of `Intl.NumberFormat`. Only in code.')], [['num(12345.6)', '12,345.6']], { find: 'format thousands comma decimals money currency price euro dollar', see: ['percent', 'amount', 'textOf'] }),
  fn('percent', NUMBERS, 'share', 'A share as a percentage.', [need('share', 'number', 'From 0 to 1.')], [['percent(0.93)', '93%'], ['percent(5 / 8)', '63%']], { find: 'percentage part ratio', see: ['num'] }),
  fn('amount', NUMBERS, 'value, unit, options', 'A number with its unit, in the language of the app.', [V(), need('unit', 'text', 'A name in English: `minute`, `hour`, `day`, `kilometer`, `kilogram`, `liter`, `celsius`…'), p('options', 'object', 'Those of `Intl.NumberFormat`. Only in code.')], [["amount(3, 'day')", '3 days'], ["amount(12, 'kilometer')", '12 km']], { find: 'unit measure km kg minutes hours', see: ['num'] }),

  // ---- Texts
  fn('upper', TEXTS, 'text', 'A text in capitals.', [T()], [["upper('Notes')", 'NOTES']], { find: 'uppercase capital' , see: ['lower'] }),
  fn('lower', TEXTS, 'text', 'A text in small letters.', [T()], [["lower('Notes')", 'notes']], { find: 'lowercase small', see: ['upper'] }),
  fn('trim', TEXTS, 'text', 'A text without spaces at its ends.', [T()], [["trim('  Ken ')", 'Ken']], { find: 'spaces strip clean' }),
  fn('length', TEXTS, 'value', 'How many letters a text has, or how many things a list.', [need('value', 'text or list', 'What to count.')], [["length('Notes')", 5], ["length('😀')", 1]], { find: 'count letters characters size', see: ['words', 'count'] }),
  fn('words', TEXTS, 'text', 'How many words a text has, in Japanese and Chinese, too.', [T()], [["words('One more glass')", 3]], { find: 'count word wordcount', see: ['length'] }),
  fn('letters', TEXTS, 'text, from, to', 'Some letters of a text, by their place. The first is 1.', [T(), p('from', 'number', 'The first one.', '1'), p('to', 'number', 'The last one. Without it you get one letter.', 'from')], [["letters('Notes', 1, 3)", 'Not'], ["letters('Notes', 5)", 's']], { find: 'substring slice part cut first' }),
  fn('replace', TEXTS, 'text, from, to', 'A text with every place where something stands changed.', [T(), need('from', 'text', 'What to look for.'), need('to', 'text', 'What to put there.')], [["replace('a-b-c', '-', ' ')", 'a b c']], { find: 'substitute change swap' }),
  fn('split', TEXTS, 'text, by', 'Cuts a text into a list. Empty pieces are left out.', [T(), p('by', 'text', 'Where to cut. Without it: at each new line.', "'\\n'")], [["split('red, blue', ',')", ['red', 'blue']]], { find: 'cut list lines comma separate', see: ['join'] }),
  fn('join', TEXTS, 'list, by', 'A list as one text.', [L, p('by', 'text', 'What goes between. Without it: a comma, as the language writes it.')], [["join(['red', 'blue'])", 'red, blue'], ["join(['a', 'b'], ' + ')", 'a + b']], { find: 'combine concat list text', see: ['split'] }),
  fn('contains', TEXTS, 'where, what', 'Whether a text has another in it, or a list a thing.', [need('where', 'text or list', 'Where to look. In a text, capitals don\'t matter.'), need('what', 'text', 'What to look for. An empty text is in every other one.')], [["contains('Snow Country', 'snow')", true], ["contains(['a', 'b'], 'c')", false]], { find: 'includes has search filter find', see: ['where'], body: ['In the layout this makes a search: "Only those that" of a list is `contains(title, search)`.'] }),
  fn('plural', TEXTS, 'count, one, several', 'The word for one, or the word for several.', [V('count', 'How many.'), need('one', 'text', 'The word for 1.'), need('several', 'text', 'The word for any other number.')], [["plural(1, 'glass', 'glasses')", 'glass'], ["plural(3, 'glass', 'glasses')", 'glasses']], { find: 'singular word many', see: ['tn'] }),
  fn('empty', TEXTS, 'value', 'Whether there is nothing in it: no value, an empty text or an empty list.', [need('value', 'any value', 'What to look at. The number 0 isn\'t empty.')], [["empty('')", true], ['empty([1, 2])', false]], { find: 'blank nothing missing null', see: ['length'] }),

  // ---- Lists
  fn('count', LISTS, 'list, field, value', 'How many things are in a list, or how many of them have something.', [L, FIELD, p('value', 'any value', 'What the field has to be. Without it: anything but empty, 0 and no.')], [["count(['a', 'b', 'c'])", 3], ["count([{ done: true }, { done: false }], 'done')", 1]], { find: 'number of how many length size', see: ['where', 'sum', 'length'] }),
  fn('sum', LISTS, 'list, field', 'All numbers of a list together.', [L, FIELD], [['sum([2, 3, 4])', 9], ["sum([{ pages: 10 }, { pages: 5 }], 'pages')", 15]], { find: 'total add plus', see: ['average', 'count'] }),
  fn('average', LISTS, 'list, field', 'The middle of the numbers in a list. 0 for an empty one.', [L, FIELD], [['average([2, 4, 6])', 4]], { find: 'mean middle', see: ['sum'] }),
  fn('first', LISTS, 'list', 'The first thing of a list.', [L], [["first(['a', 'b'])", 'a']], { find: 'start begin top', see: ['last'] }),
  fn('last', LISTS, 'list', 'The last thing of a list.', [L], [["last(['a', 'b'])", 'b']], { find: 'end newest latest', see: ['first', 'lastOf'] }),
  fn('lastOf', LISTS, 'list, many', 'The last so many things of a list.', [L, need('many', 'number', 'How many.')], [['lastOf([5, 6, 7, 8], 2)', [7, 8]]], { find: 'tail recent week newest', see: ['last', 'lastDays'] }),
  fn('sorted', LISTS, 'list, field, down', 'The list in order. The list itself stays as it is.', [L, FIELD, p('down', 'yes or no', 'The other way round: the biggest or the last first.', 'false')], [['sorted([3, 1, 2])', [1, 2, 3]], ["sorted([{ title: 'Momo' }, { title: 'Emil' }], 'title')", [{ title: 'Emil' }, { title: 'Momo' }]]], { body: ['The latest first: `sorted(data.books, \'due\', true)`. In the layout, "In order of" of a list does it without a sum.'], find: 'sort order alphabet arrange latest first newest', see: ['where', 'compareText'] }),
  fn('where', LISTS, 'list, field, value', 'The things of a list whose field is this.', [L, need('field', 'text', 'The name of the field.'), p('value', 'any value', 'What it has to be. Without it: anything but empty, 0 and no.')], [["where([{ title: 'Momo', done: true }, { title: 'Emil', done: false }], 'done')", [{ title: 'Momo', done: true }]]], { body: ['Of your own data: `where(data.books, \'done\', true)` in code, and `{count(where(books, \'done\', true))}` in a text. For more than one field at once, `data.books.filter((book) => book.done && book.pages > 100)` is the way in code.'], find: 'filter select only those', see: ['find', 'count', 'sorted'] }),
  fn('find', LISTS, 'list, field, value', 'The first thing of a list whose field is this.', [L, need('field', 'text', 'The name of the field.'), p('value', 'any value', 'What it has to be.')], [["find([{ id: 'a', title: 'Momo' }, { id: 'b', title: 'Emil' }], 'id', 'b')", { id: 'b', title: 'Emil' }]], { body: ['It is the thing itself and not a copy: `find(data.books, \'id\', id).done = true` changes the book in the list. When there is none you get nothing, so look before you go on.'], find: 'search look up get by id', see: ['where'] }),
  fn('upTo', LISTS, 'many', 'The numbers from 1 to this one, as a list.', [need('many', 'number', 'The last number, at most 10,000.')], [['upTo(4)', [1, 2, 3, 4]]], { find: 'range numbers repeat loop' }),
  fn('pick', LISTS, 'list', 'One thing of a list, by chance.', [L], null, { onlyCode: true, example: "when.pressed('ask', () => {\n  data.question = pick(data.questions);\n});", find: 'random choose any one', see: ['random', 'shuffle'] }),
  fn('shuffle', LISTS, 'list', 'The things of a list in a new order, by chance. The list itself stays as it is.', [L], null, { onlyCode: true, example: "when.pressed('mix', () => {\n  data.cards = shuffle(data.cards);\n});", find: 'random mix order', see: ['pick'] }),

  // ---- Days and time
  {
    id: 'days', kind: 'topic', group: DAYS, title: 'How days are written', code: '', find: 'date format iso year month day string compare before after',
    text: 'A day is a text such as `2026-12-30`: the year, the month and the day. It is the same day in every time zone.',
    body: [
      { list: [
        'So days can be compared like numbers: `data.due < today()` is true when it is over.',
        'A list of things goes in order of its days by itself: `sorted(data.books, \'due\')`.',
        'The pieces are `letters(day, 1, 4)` for the year, `letters(day, 6, 7)` for the month and `letters(day, 9, 10)` for the day.',
        'No day at all is an empty text.',
      ] },
      'For people, write it with `dayText()` or `dateText()`. In `{…}` a day is written out by itself.',
      'A moment has a time, too. `now()` gives it as a number, and notes have texts such as `2026-12-30T08:15:00Z`. `timeText()`, `momentText()` and `relativeText()` take both.',
    ],
    see: ['today', 'addDays', 'dayText', 'data-kinds'],
  },
  fn('today', DAYS, 'options', 'The day it is, such as `2026-12-30`.', [p('options', 'object', '`{ endsAt: 4 }`: the day ends at four in the morning, for whoever is up late. Only in code.')], [['today()', null]], { find: 'date now day current', see: ['now', 'addDays', 'dayText'] }),
  fn('now', DAYS, '', 'This moment, to keep or to show with the functions below.', [], [['now()', null], ['timeText(now())', null]], { find: 'time timestamp current moment clock', see: ['today', 'timeText', 'momentText'] }),
  fn('hour', DAYS, '', 'The hour it is, from 0 to 23.', [], [['hour()', null]], { find: 'time clock morning evening', see: ['now'] }),
  fn('addDays', DAYS, 'day, many', 'The day so many days later, or earlier with a minus.', [D(), need('many', 'number', 'How many days.')], [["addDays('2026-12-30', 3)", '2027-01-02'], ["addDays('2026-03-01', -1)", '2026-02-28']], { find: 'date plus later tomorrow next week', see: ['daysBetween', 'today'] }),
  fn('daysBetween', DAYS, 'from, to', 'How many days from one day to another.', [need('from', 'day', 'The first day.'), need('to', 'day', 'The other day. Earlier than the first gives a minus.')], [["daysBetween('2026-12-24', '2026-12-31')", 7]], { find: 'difference until since countdown', see: ['addDays'] }),
  fn('weekday', DAYS, 'day, size', 'The name of the day of the week.', [p('day', 'day', 'A day.', 'today()'), p('size', 'text', '`long`, `short` or `narrow`.', "'long'")], [["weekday('2026-12-30')", 'Wednesday'], ["weekday('2026-12-30', 'short')", 'Wed']], { find: 'monday sunday name week', see: ['weekdayNumber'] }),
  fn('weekdayNumber', DAYS, 'day', 'The number of the day in the week: 1 for Monday to 7 for Sunday.', [p('day', 'day', 'A day.', 'today()')], [["weekdayNumber('2026-12-30')", 3]], { find: 'monday sunday weekend week', see: ['weekday'] }),
  fn('lastDays', DAYS, 'many', 'The last so many days as a list, with today at the end.', [p('many', 'number', 'How many.', '7')], [['lastDays(3)', null]], { find: 'week history chart recent', see: ['lastOf', 'addDays'] }),
  fn('dayOf', DAYS, 'date', 'The day of a JavaScript `Date`, as a text.', [need('date', 'Date', 'A moment.')], [['dayOf(new Date(2026, 11, 30))', '2026-12-30']], { onlyCode: true, find: 'convert date object', see: ['dateOf', 'today'] }),
  fn('dayText', DAYS, 'day', 'A day in few words: Today, Tomorrow, Wed, 30 Dec.', [D()], [['dayText(today())', 'Today'], ['dayText(addDays(today(), 1))', 'Tomorrow']], { find: 'format friendly date', see: ['dateText', 'momentText'] }),
  fn('dateText', DAYS, 'day, options', 'A day or a moment written out, in the order that is usual where the person lives.', [need('day', 'day or moment', 'A day, `now()`, a `Date`, or a time such as `note.updated_at`.'), p('options', 'object', 'Those of `Intl.DateTimeFormat`, such as `{ month: \'long\', year: \'numeric\' }`. Only in code.')], [["dateText('2026-12-30')", '30 Dec 2026']], { find: 'format date write', see: ['dayText', 'timeText'] }),
  fn('timeText', DAYS, 'moment', 'The time of a moment, such as 14:30 or 2:30 PM.', [need('moment', 'moment', '`now()`, a `Date`, or a time such as `note.updated_at`.')], [['timeText(now())', null]], { find: 'clock hour minute format', see: ['now', 'momentText'] }),
  fn('momentText', DAYS, 'moment', 'A moment in few words: Today 14:30, else the day, as `dayText()` writes it.', [need('moment', 'moment', '`now()`, a `Date`, or a time such as `note.updated_at`.')], [['momentText(now())', null]], { find: 'when last changed format', see: ['relativeText', 'timeText'] }),
  fn('relativeText', DAYS, 'moment', 'A moment as seen from now: in 10 minutes, yesterday, 3 days ago.', [need('moment', 'moment', 'A day, `now()`, a `Date`, or a time such as `note.updated_at`.')], [['relativeText(addDays(today(), -3))', '3 days ago']], { find: 'ago since until format', see: ['momentText'] }),
  { id: 'if', kind: 'field', group: 'Only in sums', onlySums: true, code: 'if(test, yes, no)', text: 'One value or another, in a sum. In code, write `test ? yes : no`.', params: [need('test', 'yes or no', 'What to look at. 0, an empty text and an empty list count as no.'), need('yes', 'any value', 'What it is then.'), need('no', 'any value', 'What it is otherwise.')], tries: [["if(5 > 3, 'more', 'less')", 'more']], find: 'condition either or ternary', see: ['sums-in-texts'] },
  {
    id: 'FUNCTIONS', kind: 'value', group: 'Only in code', code: 'FUNCTIONS', find: 'all functions table object by name', text: 'All functions that sums know, in one object by name. For a module that works out sums itself.',
    example: "when.pressed('work', () => {\n  const name = 'sum';\n  toast(textOf(FUNCTIONS[name](data.week)));\n});", see: ['sums-in-texts'],
  },
];
