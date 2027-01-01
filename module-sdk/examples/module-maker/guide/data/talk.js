// Talking to the person (made/messages.js, made/texts.js).
import { gives, inside, need, p } from './tools.js';

const TITLE = (text) => need('title', 'text', text);
const VALUES = p('…', 'any value', 'Everything else fills in words: `{title}` in the text is `title` here.');

export default [
  {
    id: 'toast', kind: 'command', group: 'Messages', code: 'toast(text, options)', find: 'message snackbar notification say tell undo notify alert popup',
    text: 'Says something for a moment, at the bottom of the screen.',
    params: [
      need('text', 'text', 'What to say. It is translated, and sums in `{…}` are worked out.'),
      ...inside('options', p('undo', 'function', 'Puts a button Undo in the message, which does this.'), p('action', 'object', 'Another button: `{ label, run }`.'), VALUES),
    ],
    gives: gives('function', 'Takes the message away at once.'),
    body: ['It stays 4 seconds, or 7 when there is a button, and longer while someone points at it. Screen readers read it out.'],
    example: "when.pressed('remove', (book, index) => {\n  const [gone] = data.books.splice(index, 1);\n  toast('{title} was deleted', { title: gone.title, undo: () => data.books.splice(index, 0, gone) });\n});",
    see: ['ui.toast', 'confirm', 'tell'],
  },
  {
    id: 'tell', kind: 'command', group: 'Messages', code: 'await tell(title, text)', find: 'alert info help window explain message ok',
    text: 'Says something in a window with one button.',
    params: [TITLE('The heading.'), p('text', 'text', 'What to say.', "''")],
    gives: gives('yes or no', '`true` for the button, `null` when they closed it in another way.'),
    example: "when.pressed('help', () => tell('How it works', 'Press the plant once a day.'));", see: ['toast', 'dialog'],
  },
  {
    id: 'confirm', kind: 'command', group: 'Questions', code: 'await confirm(title, options)', find: 'yes no sure question dialog delete ok cancel window',
    text: 'Asks whether to go on, in a window with two buttons.',
    params: [
      TITLE('The question.'),
      ...inside('options', p('text', 'text', 'More about it, under the question.'), p('ok', 'text', 'What the button says. Better a verb, such as Delete.', "'OK'"), p('danger', 'yes or no', 'Red, for what can\'t be taken back.', 'false'), VALUES),
    ],
    gives: gives('yes or no', '`true` when they pressed the button, `false` for Cancel, Escape and a press beside the window.'),
    example: "when.pressed('clear', async () => {\n  if (await confirm('Delete all books?', { text: 'This can\\'t be undone.', ok: 'Delete', danger: true })) data.books = [];\n});",
    see: ['toast', 'ask', 'choose'],
  },
  {
    id: 'ask', kind: 'command', group: 'Questions', code: 'await ask(title, options)', find: 'prompt input text name type enter question window user',
    text: 'Asks for a line of text, in a window.',
    params: [
      TITLE('What to ask.'),
      ...inside('options', p('value', 'text', 'What is there already, to change it.', "''"), p('label', 'text', 'What stands over the field.'), p('hint', 'text', 'Shows while nothing is written.'), p('ok', 'text', 'What the button says.', "'OK'"), p('most', 'number', 'How many letters fit in.', '200'), VALUES),
    ],
    gives: gives('text', 'Without spaces at its ends, and never empty. `null` when they pressed Cancel.'),
    example: "when.pressed('add', async () => {\n  const title = await ask('What is it called?', { ok: 'Add' });\n  if (title) data.books.push({ title });\n});",
    see: ['choose', 'confirm'],
  },
  {
    id: 'choose', kind: 'command', group: 'Questions', code: 'await choose(title, options)', find: 'select pick one option list radio menu question window',
    text: 'Lets the person pick one of several, in a window.',
    params: [
      TITLE('What to ask.'),
      need('options', 'list', 'Texts, which are translated, or things with a `title` or a `name`.'),
    ],
    gives: gives('the one that was picked', 'The text or the thing itself. `null` when they pressed Cancel, or when there is nothing to choose from.'),
    body: ['A press on one of them is the answer, and the window closes.'],
    example: "when.pressed('size', async () => {\n  const size = await choose('Which size?', ['Small', 'Medium', 'Large']);\n  if (size) data.size = size;\n});",
    see: ['ask', 'openMenu'],
  },
  {
    id: 't', kind: 'command', group: 'Words', code: 't(text, values)', find: 'translate translation language words i18n fill in template',
    text: 'The translation of a text in the language of the app, with the sums in `{…}` worked out.',
    params: [need('text', 'text', 'As it is in the language that you write the module in. The translations are under Words.'), p('values', 'object', 'Names to fill in, before those of the data.')],
    gives: gives('text', 'Numbers and days are written the way the language does.'),
    body: ['The commands that talk to the person, and the words of the parts, do this by themselves. You need it for text that you put on the page yourself, and for what you write into a note.'],
    example: 'when.changes(\'books\', () => {\n  data.line = t(\'{name} has read {n} books\', { name: data.name, n: count(data.books) });\n});',
    see: ['tn', 'textOf', 'sums-in-texts', 'tip-languages'],
  },
  {
    id: 'tn', kind: 'command', group: 'Words', code: 'tn(n, one, several, values)', find: 'plural count number singular translate',
    text: 'A text with a number in it, for languages that tell one from several.',
    params: [need('n', 'number', 'How many. It is `{n}` in the text.'), need('one', 'text', 'The text for one.'), need('several', 'text', 'The text for any other number. This is the one that is translated.'), p('values', 'object', 'More to fill in.')],
    gives: gives('text', 'Japanese and Chinese have one form for all numbers.'),
    example: 'when.pressed(\'count\', () => toast(tn(data.books.length, \'{n} book\', \'{n} books\')));',
    see: ['t', 'plural'],
  },
  {
    id: 'textOf', kind: 'command', group: 'Words', code: 'textOf(value)', find: 'format show string write display value',
    text: 'A value the way people read it, as sums in texts write it.',
    params: [need('value', 'any value', 'A number, a day, yes or no, a list or a thing.')],
    gives: gives('text', 'Numbers with at most 2 digits after the point, days such as 30 Dec 2026, Yes or No, lists with commas, of a thing its title.'),
    example: "when.pressed('copy', () => {\n  copyText(data.books.map((book) => `${book.title}: ${textOf(book.due)}`).join('\\n'));\n});", see: ['t', 'num', 'dateText'],
  },
];
