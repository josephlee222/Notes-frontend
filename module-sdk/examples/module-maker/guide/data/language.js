// Language, words and days beyond the functions (kit/texts.js, kit/dates.js).
import { gives, inside, need, p } from './tools.js';

const NAMES = "{ en: 'Water', ja: '水', 'zh-Hans': '水', 'zh-Hant': '水' }";

export default [
  { id: 'language', group: 'Language', code: 'language()', find: 'locale english japanese chinese current now', text: 'Returns the current language of the module.', gives: gives('text', "`en`, `ja`, `zh-Hans` or `zh-Hant`. `en` if the module has no translations for the app's language"), example: "when.opens(() => {\n  if (language() === 'ja') data.unit = '杯';\n});", see: ['locale', 't', 'tip-languages'] },
  { id: 'locale', group: 'Language', code: 'locale()', find: 'intl format region british american', text: "Returns the locale for dates and numbers, for use with the browser's `Intl`. English can be regional, such as `en-GB`.", gives: gives('text', ''), example: "when.pressed('month', () => {\n  toast(new Date().toLocaleDateString(locale(), { month: 'long' }));\n});", see: ['intl', 'dateText', 'language'] },
  {
    id: 'intl', group: 'Language', code: 'intl(kind, options)', find: 'format number date list collator relative tool',
    text: 'Returns an `Intl` object of the browser for the current language. Objects are cached, as creating them is slow.',
    params: [need('kind', 'text', '`NumberFormat`, `DateTimeFormat`, `ListFormat`, `Collator`…'), p('options', 'object', 'Options for the object')], gives: gives('object', ''),
    tries: [["intl('ListFormat', { type: 'conjunction' }).format(['tea', 'milk'])", 'tea and milk']], see: ['locale', 'num', 'dateText'],
  },
  { id: 'named', group: 'Language', code: 'named(names)', find: 'translation by language pick several', text: 'Selects the value for the current language.', params: [need('names', 'object', 'One value per language. English is required.')], gives: gives('any', 'Value for the current language, or the English value if there is none'), tries: [[`named(${NAMES})`, 'Water']], see: ['t', 'language'] },
  {
    id: 'speak', group: 'Language', code: 'await speak(language, texts)', find: 'set language translation load switch words',
    text: 'Changes the language and its translations. At startup, the module does this automatically with the [Translations](tip-languages) tab.',
    params: [need('language', 'text', '`en`, `ja`, `zh-Hans` or `zh-Hant`'), p('texts', 'object', 'Per language, an object with translations or a function that loads it', '{}')],
    example: "when.pressed('japanese', async () => {\n  await speak('ja', { ja: { 'Hello': 'こんにちは' } });\n  toast('Hello');\n});", see: ['t', 'language', 'outside-kit'],
  },
  { id: 'commas', group: 'Text', code: 'commas(...parts)', find: 'join list separator japanese put together', text: 'Joins text with the comma of the current language. Empty values are left out.', params: [need('...parts', 'text or list', 'Values to join')], gives: gives('text', ''), tries: [["commas('Tokyo', '', 'Wednesday')", 'Tokyo, Wednesday']], see: ['join'] },
  { id: 'compareText', group: 'Text', code: 'compareText(a, b)', find: 'alphabet sort order collator', text: 'Compares two texts for sorting, by language rules. 2 comes before 10.', params: [need('a', 'text', 'First text'), need('b', 'text', 'Second text')], gives: gives('number', 'Below 0 if `a` comes first, above 0 if `b` comes first, 0 if they are equal'), tries: [["['B10', 'a', 'B2'].sort(compareText)", ['a', 'B2', 'B10']]], see: ['sorted'] },
  {
    id: 'titleOf', group: 'Text', code: 'titleOf(note)', find: 'note name untitled locked', text: 'Returns the display title of a note: its title, "Untitled" or "Locked note".',
    params: [need('note', 'note', 'Note')], gives: gives('text', ''), tries: [["titleOf({ title: '' })", 'Untitled'], ["titleOf({ title: 'Kyoto' })", 'Kyoto']], see: ['a-note'],
  },
  {
    id: 'trouble', group: 'Text', code: 'trouble(error, otherwise, own)', find: 'error message words explain catch failed tell people',
    text: 'Returns a readable message for an app error.',
    params: [need('error', 'error', 'Caught error'), p('otherwise', 'text', 'Message for unknown errors', "'Action failed. Try again.'"), p('own', 'object', "Custom messages by error code: `{ storage_full: 'No room for more books.' }`")],
    gives: gives('text', "Message in the app's language"),
    body: ['Uncaught errors in `when` events show this message automatically.'],
    example: "when.pressed('save', async () => {\n  try {\n    await notes.create({ title: data.draft });\n  } catch (error) {\n    toast(trouble(error));\n  }\n});", see: ['error-codes', 'tip-errors', 'NotesError'],
  },
  { id: 'dateOf', group: 'Dates', code: 'dateOf(day)', find: 'parse date object javascript convert', text: 'Converts a date such as `2026-12-30` to a JavaScript `Date`, at noon.', params: [need('day', 'date', 'Date')], gives: gives('Date object', "`null` if the date doesn't exist"), tries: [["dateOf('2026-12-30').getDate()", 30], ["dateOf('2026-02-30')", null]], see: ['dayOf', 'days'] },
  {
    id: 'onNewDay', group: 'Dates', code: 'onNewDay(fn, options)', find: 'midnight tomorrow daily date changes',
    text: 'Runs a function when a new day starts while the module is open. `when.newDay()` also covers days that started while it was closed.',
    params: [need('fn', 'function', 'Receives the new and the previous date.'), ...inside('options', p('endsAt', 'number', 'Hour at which the day ends. With 4, 3 a.m. still belongs to the previous day.', '0'), p('busy', 'function', 'Returns `true` to delay the call, for example while someone is typing.'))],
    gives: gives('function', 'Removes the listener.'), example: "onNewDay((day) => {\n  data.heading = dateText(day);\n});", see: ['when.newDay', 'today'],
  },
];
