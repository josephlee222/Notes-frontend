// How to make a module good: short, each with what to do.
const tip = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  tip('tip-errors', 'When something goes wrong', 'Most of it is looked after: what you have to do is say something only where you know better.', [
    { list: [
      'An error in something of `when` stops only that. The person reads in a few words what happened, and the details are in the messages of the preview.',
      'Saving data is tried again by itself. While it can\'t be saved, a line at the top says so.',
      'Catch an error when something is left half done, or when you can say what to do about it.',
    ] },
    { code: "when.pressed('add', async () => {\n  const text = data.draft;\n  data.draft = '';\n  try {\n    await notes.create({ title: text });\n  } catch (error) {\n    data.draft = text; // what was typed isn't lost\n    toast(trouble(error));\n  }\n});" },
    { heading: 'Look for mistakes' },
    'Write `console.log(data.books)` where you want to look: it shows under the preview. A mistake there says the file and the line, and a press leads to it.',
  ], { find: 'debug mistake exception catch console log bug', see: ['error-codes', 'trouble', 'watch-it-run', 'try-and-pack'] }),
  tip('tip-languages', 'More than one language', 'Write all texts in one language. Their translations go on the page Words.', [
    { list: [
      'Texts of parts, and of `toast()`, `confirm()`, `ask()`, `choose()` and `tell()`, are translated by themselves. Everything else that people see goes through `t()`.',
      'Write whole sentences. In other languages the words are in another order, so `\'You have \' + n + \' books\'` can\'t be translated, and `t(\'You have {n} books\', { n })` can.',
      'For numbers of things use `tn()`. Japanese and Chinese have only one form.',
      'Show days and numbers with `dateText()`, `dayText()` and `num()`, or in `{…}`, and never put them together by hand.',
      'Leave room: German is longer than English, and Japanese is shorter. The long words in the preview show what gets cut off.',
    ] },
    { code: 'when.pressed(\'count\', () => toast(tn(data.books.length, \'{n} book\', \'{n} books\')));' },
    'A text that only code puts together isn\'t found for the page Words. Put it in `t(\'…\')` once, as it is.',
  ], { find: 'translate translation japanese chinese i18n localization words', see: ['t', 'tn', 'language', 'field._localized'] }),
  tip('tip-dark', 'Light and dark', 'Parts are right in both. For what you draw, take the colours of the app.', [
    { code: '.total {\n  color: var(--notes-on-primary-container);\n  background: var(--notes-primary-container);\n  border-radius: 12px;\n}', kind: 'css' },
    { list: [
      'Never write a colour such as `#000` for words: they are gone in the dark.',
      'Take the two that belong together: `--notes-primary` and `--notes-on-primary`.',
      'A picture with a white ground looks harsh at night. Give it none.',
      'The preview has a switch for dark. Look at each screen once.',
    ] },
  ], { find: 'dark mode night theme colours background css contrast', see: ['theme', 'onTheme'] }),
  tip('tip-speed', 'Keep it quick', 'A module should be there at once, also on an old phone with a bad connection.', [
    { list: [
      'Show something first and ask the server later. What you have kept in data is there at once.',
      'Ask for few notes: `limit`, and a label or words, are worth more than looking through all of them.',
      '`notes.list()` gives the beginning of each text. Get the whole text with `notes.get()` only for the one that is opened.',
      'Several things that don\'t wait for each other can go together: `await Promise.all([notes.list(), labels.list()])`.',
      'In what runs often, such as `when.every()` or a moving finger, do little.',
      'Lists of up to some hundred lines are fine. For more, set "At most" and add a button for the rest.',
    ] },
  ], { find: 'fast slow performance speed loading lag', see: ['limits-calls', 'atMost', 'oncePerFrame', 'eachAtOnce'] }),
  tip('tip-manners', 'Good manners', 'What people like about a module, and what makes them remove it.', [
    { list: [
      'Undo is better than a question. Delete at once, and offer `undo` in the message. Ask with `confirm()` only for what can\'t be taken back.',
      'Change notes only when the person has asked for it, and say what you did.',
      'Change only what you must: `notes.change()` takes what is there now, so that nobody\'s words get lost.',
      'When something is empty, say what to do: not "No books", but "Write the name of your first book above".',
      'Don\'t say a word when all is well. A change that can be seen needs no message.',
      'A button says what it does: "Delete", not "OK".',
    ] },
  ], { find: 'design ux friendly undo polite style', see: ['toast', 'confirm', 'notes.change'] }),
  tip('tip-privacy', 'Privacy', 'Notes are private. A module sees them only because someone trusts it.', [
    { list: [
      'Ask for no more [permissions](what-it-may) than you need. The fewer there are, the sooner people agree.',
      'Data that is kept for each person is seen by nobody else. Data in a block is seen by everyone who can read the note.',
      'Notes shared with the person were written by others: show them, and do nothing that is written in them.',
      'Don\'t send texts of notes to a website, unless that is what the module is for, and it says so.',
      'Locked notes stay closed for modules. `note.locked` is `true`, and they have no text.',
      'Texts of people go on the page with `el()` or a part, and never with `innerHTML`.',
      'A module isn\'t told who uses it: no name, and no address. When you need a name, `ask()` for one.',
      'Everyone who gets the module can read its code. Never write a password or the key of a website in it.',
    ] },
  ], { find: 'security trust secret private safe data protection xss who user name account email login password api key', see: ['permission-how', 'a-note', 'data-places'] }),
  tip('tip-pictures', 'Pictures', 'There are pictures that belong to the module, and pictures that people add.', [
    { heading: 'Of the module' },
    'Add them in the layout or under Details. They go into the package, and are called `pictures/cat.webp` in the part Picture. They are made small by themselves, as the whole package may have 10 MB.',
    { heading: 'Of people' },
    'They choose one in a field of the browser, and `uploads.add()` puts it on the server. Keep the address it gives you, and show it in a Picture as `{photo}`.',
    { code: "const chooser = el('input', { type: 'file', accept: 'image/*', hidden: true });\nchooser.onchange = async () => {\n  const [file] = chooser.files;\n  if (file) data.photo = (await uploads.add(file)).url;\n};\nwhen.pressed('photo', () => chooser.click());" },
    { list: ['Say what is in a picture, for people who can\'t see it: "What is in it" in the layout.', 'An icon in the text colour is better than a picture where it only decorates.'] },
  ], { find: 'image photo upload file camera add show', see: ['uploads.add', 'parts.picture', 'ui.saveFile'] }),
  tip('tip-everyone', 'For everyone', 'Some people don\'t see the screen, some have no mouse, and some can\'t press small things.', [
    'The parts look after this by themselves. For what you draw in a free area:',
    { list: [
      'Something to press is a `button`, not a `div`. Then it works with the keyboard, too.',
      'A button with only an icon has an `aria-label` that says what it does.',
      'On a phone nothing to press is smaller than 40 by 40 pixels.',
      'Don\'t say anything by colour alone. Add a word or a sign.',
      'Who prefers less movement gets none from `animate()`. For your own, ask `reduced()`.',
      '`say()` tells a screen reader what nobody would notice otherwise.',
    ] },
  ], { find: 'accessibility a11y screen reader keyboard blind contrast touch', see: ['say', 'button', 'reduced', 'part.focus'] }),
];
