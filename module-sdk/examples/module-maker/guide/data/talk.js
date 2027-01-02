// Talking to the person (made/messages.js, made/texts.js).
import { gives, inside, need, p } from './tools.js';

const TITLE = (text) => need('title', 'text', text);
const VALUES = p('…', 'any', 'Values for the text: `{title}` is replaced with `title`.');

export default [
  {
    id: 'toast', kind: 'command', group: 'Messages', code: 'toast(text, options)', find: 'message snackbar notification say tell undo notify alert popup',
    text: 'Shows a short message at the bottom of the screen.',
    params: [
      need('text', 'text', 'Message text. It is translated, and formulas in `{…}` are calculated.'),
      ...inside('options', p('undo', 'function', 'Adds an "Undo" button that runs this function.'), p('action', 'object', 'Custom button: `{ label, run }`'), VALUES),
    ],
    gives: gives('function', 'Closes the message.'),
    body: ['Messages stay for 4 seconds, or 7 with a button, and longer while the pointer is over them. Screen readers read them aloud.'],
    example: "when.pressed('remove', (book, index) => {\n  const [gone] = data.books.splice(index, 1);\n  toast('{title} deleted', { title: gone.title, undo: () => data.books.splice(index, 0, gone) });\n});",
    see: ['ui.toast', 'confirm', 'tell'],
  },
  {
    id: 'tell', kind: 'command', group: 'Dialogs', code: 'await tell(title, text)', find: 'alert info help window explain message ok',
    text: 'Shows a dialog with one button.',
    params: [TITLE('Dialog title'), p('text', 'text', 'Text to show', "''")],
    gives: gives('yes/no', '`true` for the button, `null` if closed another way'),
    example: "when.pressed('help', () => tell('How it works', 'Press the plant once a day.'));", see: ['toast', 'dialog'],
  },
  {
    id: 'confirm', kind: 'command', group: 'Dialogs', code: 'await confirm(title, options)', find: 'yes no sure question dialog delete ok cancel window',
    text: 'Asks for confirmation in a dialog with two buttons.',
    params: [
      TITLE('Question'),
      ...inside('options', p('text', 'text', 'Text below the question'), p('ok', 'text', 'Button text, preferably a verb such as "Delete"', "'OK'"), p('danger', 'yes/no', "Red button, for actions that can't be undone", 'false'), VALUES),
    ],
    gives: gives('yes/no', '`true` for the button, `false` for "Cancel", Escape or a press outside the dialog'),
    example: "when.pressed('clear', async () => {\n  if (await confirm('Delete all books?', { text: 'This can\\'t be undone.', ok: 'Delete', danger: true })) data.books = [];\n});",
    see: ['toast', 'ask', 'choose'],
  },
  {
    id: 'ask', kind: 'command', group: 'Dialogs', code: 'await ask(title, options)', find: 'prompt input text name type enter question window user',
    text: 'Asks for a line of text in a dialog.',
    params: [
      TITLE('Question'),
      ...inside('options', p('value', 'text', 'Initial text, for editing', "''"), p('label', 'text', 'Field label'), p('hint', 'text', 'Placeholder, shown while the field is empty'), p('ok', 'text', 'Button text', "'OK'"), p('most', 'number', 'Maximum number of characters', '200'), VALUES),
    ],
    gives: gives('text', 'The trimmed text, never empty. `null` if cancelled.'),
    example: "when.pressed('add', async () => {\n  const title = await ask('Book title', { ok: 'Add' });\n  if (title) data.books.push({ title });\n});",
    see: ['choose', 'confirm'],
  },
  {
    id: 'choose', kind: 'command', group: 'Dialogs', code: 'await choose(title, options)', find: 'select pick one option list radio menu question window',
    text: 'Lets the user select an option in a dialog.',
    params: [
      TITLE('Question'),
      need('options', 'list', 'Texts, which are translated, or objects with a `title` or `name`'),
    ],
    gives: gives('text or object', 'The selected option. `null` if cancelled or if there are no options.'),
    body: ['Pressing an option selects it and closes the dialog.'],
    example: "when.pressed('size', async () => {\n  const size = await choose('Select a size', ['Small', 'Medium', 'Large']);\n  if (size) data.size = size;\n});",
    see: ['ask', 'openMenu'],
  },
  {
    id: 't', kind: 'command', group: 'Text', code: 't(text, values)', find: 'translate translation language words i18n fill in template',
    text: "Returns the translation of a text in the app's language, with formulas in `{…}` calculated.",
    params: [need('text', 'text', 'Text in the source language. Translations are in the "Translations" tab.'), p('values', 'object', 'Values by name. They take precedence over variables with the same name.')],
    gives: gives('text', 'Numbers and dates use the format of the language.'),
    body: ['Messages, dialogs and components are translated automatically. Use this only for text that your code adds to the page or to a note.'],
    example: 'when.changes(\'books\', () => {\n  data.line = t(\'{name} has read {n} books\', { name: data.name, n: count(data.books) });\n});',
    see: ['tn', 'textOf', 'sums-in-texts', 'tip-languages'],
  },
  {
    id: 'tn', kind: 'command', group: 'Text', code: 'tn(n, one, several, values)', find: 'plural count number singular translate',
    text: 'Returns a singular or plural text for a number.',
    params: [need('n', 'number', 'Number, `{n}` in the text'), need('one', 'text', 'Singular text'), need('several', 'text', 'Plural text, for all other numbers. Only this one is translated.'), p('values', 'object', 'Additional values for the text')],
    gives: gives('text', 'Japanese and Chinese use one form for all numbers.'),
    example: 'when.pressed(\'count\', () => toast(tn(data.books.length, \'{n} book\', \'{n} books\')));',
    see: ['t', 'plural'],
  },
  {
    id: 'textOf', kind: 'command', group: 'Text', code: 'textOf(value)', find: 'format show string write display value',
    text: 'Formats a value as text, the same way as formulas in texts.',
    params: [need('value', 'any', 'Number, date, yes/no, list or object')],
    gives: gives('text', 'Numbers with up to 2 decimal places, dates such as 30 Dec 2026, Yes or No, lists separated by commas, objects by their title'),
    example: "when.pressed('copy', () => {\n  copyText(data.books.map((book) => `${book.title}: ${textOf(book.due)}`).join('\\n'));\n});", see: ['t', 'num', 'dateText'],
  },
];
