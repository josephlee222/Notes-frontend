// Language, words and days beyond the functions (kit/texts.js, kit/dates.js).
import { gives, inside, need, p } from './tools.js';

const NAMES = "{ en: 'Water', ja: '水', 'zh-Hans': '水', 'zh-Hant': '水' }";

export default [
  { id: 'language', group: 'Language', code: 'language()', find: 'locale english japanese chinese current', text: 'The language that the module speaks now.', gives: gives('text', '`en`, `ja`, `zh-Hans` or `zh-Hant`. It is `en` when the module has no texts in the language of the app.'), example: "when.opens(() => {\n  if (language() === 'ja') data.unit = '杯';\n});", see: ['locale', 't', 'tip-languages'] },
  { id: 'locale', group: 'Language', code: 'locale()', find: 'intl format region british american', text: 'How to write dates and numbers, for the `Intl` of the browser. For who reads English it may be `en-GB`, say.', gives: gives('text', ''), example: "when.pressed('month', () => {\n  toast(new Date().toLocaleDateString(locale(), { month: 'long' }));\n});", see: ['intl', 'dateText', 'language'] },
  {
    id: 'intl', group: 'Language', code: 'intl(kind, options)', find: 'format number date list collator relative',
    text: 'One of the `Intl` tools of the browser, for the language now. Making one takes long, so they are kept.',
    params: [need('kind', 'text', '`NumberFormat`, `DateTimeFormat`, `ListFormat`, `Collator`…'), p('options', 'object', 'What that tool takes.')], gives: gives('object', ''),
    tries: [["intl('ListFormat', { type: 'conjunction' }).format(['tea', 'milk'])", 'tea and milk']], see: ['locale', 'num', 'dateText'],
  },
  { id: 'named', group: 'Language', code: 'named(names)', find: 'translation by language pick', text: 'The one for the language now, out of several.', params: [need('names', 'object', 'One for each language. English is needed.')], gives: gives('any value', 'The English one when there is none for the language.'), tries: [[`named(${NAMES})`, 'Water']], see: ['t', 'language'] },
  {
    id: 'speak', group: 'Language', code: 'await speak(language, texts)', find: 'set language translation load switch',
    text: 'Switches the language and its texts. The module does this by itself when it starts, with the words of the [Words](tip-languages) page.',
    params: [need('language', 'text', '`en`, `ja`, `zh-Hans` or `zh-Hant`.'), p('texts', 'object', 'For each language an object of texts, or a function that fetches it.', '{}')],
    example: "when.pressed('japanese', async () => {\n  await speak('ja', { ja: { 'Hello': 'こんにちは' } });\n  toast('Hello');\n});", see: ['t', 'language', 'outside-kit'],
  },
  { id: 'commas', group: 'Texts', code: 'commas(...parts)', find: 'join list separator japanese', text: 'Puts texts after each other, with a comma as the language writes it. What is empty is left out.', params: [need('...parts', 'texts or lists', 'What to join.')], gives: gives('text', ''), tries: [["commas('Tokyo', '', 'Wednesday')", 'Tokyo, Wednesday']], see: ['join'] },
  { id: 'compareText', group: 'Texts', code: 'compareText(a, b)', find: 'alphabet sort order collator', text: 'Compares two texts to sort them, as the language does. 2 comes before 10.', params: [need('a', 'text', 'One.'), need('b', 'text', 'The other.')], gives: gives('number', 'Below 0 when `a` comes first, above 0 when `b` does, 0 when they are the same.'), tries: [["['B10', 'a', 'B2'].sort(compareText)", ['a', 'B2', 'B10']]], see: ['sorted'] },
  {
    id: 'titleOf', group: 'Texts', code: 'titleOf(note)', find: 'note name untitled locked', text: 'What to call a note, whatever it has: its title, or "Untitled", or "Locked note".',
    params: [need('note', 'a note', 'The note.')], gives: gives('text', ''), tries: [["titleOf({ title: '' })", 'Untitled'], ["titleOf({ title: 'Kyoto' })", 'Kyoto']], see: ['a-note'],
  },
  {
    id: 'trouble', group: 'Texts', code: 'trouble(error, otherwise, own)', find: 'error message words explain catch failed',
    text: 'What to tell people about an error of the app.',
    params: [need('error', 'error', 'What was caught.'), p('otherwise', 'text', 'What to say when it isn\'t a known one.', "'That didn\\'t work. Try again.'"), p('own', 'object', 'Your own words for some codes: `{ storage_full: \'No room for more books.\' }`.')],
    gives: gives('text', 'In the language of the app.'),
    body: ['An error that nobody catches in something of `when` is told in this way by itself.'],
    example: "when.pressed('save', async () => {\n  try {\n    await notes.create({ title: data.draft });\n  } catch (error) {\n    toast(trouble(error));\n  }\n});", see: ['error-codes', 'tip-errors', 'NotesError'],
  },
  { id: 'dateOf', group: 'Days', code: 'dateOf(day)', find: 'parse date object javascript convert', text: 'A day such as `2026-12-30` as a `Date` of JavaScript, at noon.', params: [need('day', 'day', 'The day.')], gives: gives('Date', 'Or `null` when there is no such day.'), tries: [["dateOf('2026-12-30').getDate()", 30], ["dateOf('2026-02-30')", null]], see: ['dayOf', 'days'] },
  {
    id: 'onNewDay', group: 'Days', code: 'onNewDay(fn, options)', find: 'midnight tomorrow daily date changes',
    text: 'Runs a function when it becomes another day while the module is open. `when.newDay()` does it for the days it was closed, too.',
    params: [need('fn', 'function', 'Gets the day, and the one before.'), ...inside('options', p('endsAt', 'number', 'The hour at which the day ends. With 4, three in the morning is still the day before.', '0'), p('busy', 'function', 'Gives `true` while it has to wait, as when someone is typing.'))],
    gives: gives('function', 'Call it to stop.'), example: "onNewDay((day) => {\n  data.heading = dateText(day);\n});", see: ['when.newDay', 'today'],
  },
];
