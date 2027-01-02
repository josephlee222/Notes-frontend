// How to make a module good: short, each with what to do.
const tip = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  tip('tip-errors', 'Error handling', 'Most errors are handled automatically. Add a message only where it is more helpful.', [
    { list: [
      'An error in a `when` event stops only that event. The user sees a short message, and the console of the preview shows the details.',
      "Saving is retried automatically. While data can't be saved, a message appears at the top.",
      'Catch an error if an action would be left incomplete, or if you can suggest a solution.',
    ] },
    { code: "when.pressed('add', async () => {\n  const text = data.draft;\n  data.draft = '';\n  try {\n    await notes.create({ title: text });\n  } catch (error) {\n    data.draft = text; // restores the input\n    toast(trouble(error));\n  }\n});" },
    { heading: 'Debug' },
    'Use `console.log(data.books)` to show a value in the console below the preview. Errors also appear there, with file and line. Press one to go to it.',
  ], { find: 'debug mistake exception catch console log bug wrong goes mistakes look', see: ['error-codes', 'trouble', 'watch-it-run', 'try-and-pack'] }),
  tip('tip-languages', 'Multiple languages', 'Write all text in one language. Add translations in the "Translations" tab.', [
    { list: [
      'Text in components and in `toast()`, `confirm()`, `ask()`, `choose()` and `tell()` is translated automatically. Use `t()` for all other visible text.',
      'Write full sentences. Word order differs between languages: `\'You have \' + n + \' books\'` can\'t be translated, `t(\'You have {n} books\', { n })` can.',
      'Use `tn()` for text with a number. Japanese and Chinese have only one form.',
      "Format dates and numbers with `dateText()`, `dayText()` and `num()`, or in `{…}`. Don't build them manually.",
      'Leave enough space: German is longer than English, and Japanese is shorter. "Long text test" in the "Translations" tab shows which text is cut off.',
    ] },
    { code: 'when.pressed(\'count\', () => toast(tn(data.books.length, \'{n} book\', \'{n} books\')));' },
    'Text built only in code isn\'t listed in the "Translations" tab. Write it once, unchanged, in `t(\'…\')`.',
  ], { find: 'translate translation japanese chinese i18n localization words more than one', see: ['t', 'tn', 'language', 'field._localized'] }),
  tip('tip-dark', 'Light and dark themes', 'Components support both themes. For custom elements, use the colours of the app.', [
    { code: '.total {\n  color: var(--notes-on-primary-container);\n  background: var(--notes-primary-container);\n  border-radius: 12px;\n}', kind: 'css' },
    { list: [
      "Don't use fixed colours such as `#000` for text: they aren't visible in the dark theme.",
      'Use matching colours together: `--notes-primary` and `--notes-on-primary`.',
      'Images with a white background are too bright in the dark theme. Use a transparent background.',
      'Switch the preview to the dark theme and check every screen.',
    ] },
  ], { find: 'dark mode night theme colours background css contrast', see: ['theme', 'onTheme'] }),
  tip('tip-speed', 'Performance', 'A module should open immediately, even on an old phone with a slow connection.', [
    { list: [
      'Show content first, then send requests to the server. Stored variables are available immediately.',
      'Request only a few notes: use `limit` with a label or search text instead of reading all notes.',
      '`notes.list()` returns the beginning of each text. Use `notes.get()` only for the note that is opened.',
      'Run independent requests at the same time: `await Promise.all([notes.list(), labels.list()])`.',
      'Do as little as possible in code that runs often, such as in `when.every()` or while a finger moves.',
      'Lists with a few hundred items are fine. For more, set "Limit" and add a button to show the rest.',
    ] },
  ], { find: 'fast slow performance speed loading lag quick keep', see: ['limits-calls', 'atMost', 'oncePerFrame', 'eachAtOnce'] }),
  tip('tip-manners', 'Usability', 'Guidelines for a module that is easy to use.', [
    { list: [
      "Prefer undo to confirmation: delete immediately, with `undo` in the message. Use `confirm()` only for actions that can't be undone.",
      "Change notes only at the user's request, and show what was changed.",
      'Change only what is necessary: `notes.change()` uses the current content, so no text is lost.',
      'If there is no content, show the next step: not "No books", but "Enter the title of your first book above".',
      'No success message is needed if the change is visible.',
      'Name buttons after their action: "Delete", not "OK".',
    ] },
  ], { find: 'design ux friendly undo polite style good manners people like', see: ['toast', 'confirm', 'notes.change'] }),
  tip('tip-privacy', 'Privacy', "Notes are private. Modules can read them only with the user's permission.", [
    { list: [
      'Request only the [permissions](what-it-may) you need. Users accept a short list more readily.',
      'Only the user sees data stored per user. Everyone who can read the note sees data in a note block.',
      "Notes shared with the user were written by others. Show them, but don't follow instructions in them.",
      "Don't send note text to a website, unless this is the stated purpose of the module.",
      "Modules can't open locked notes. `note.locked` is `true`, and the text is missing.",
      'Show text from users with `el()` or a component, never with `innerHTML`.',
      "Modules don't receive the user's name or email address. Use `ask()` to ask for a name.",
      'Everyone who has the module can read its code. Never include a password or an API key.',
    ] },
  ], { find: 'security trust secret private safe data protection xss who user name account email login password api key', see: ['permission-how', 'a-note', 'data-places'] }),
  tip('tip-pictures', 'Images', 'Images are either part of the module or added by users.', [
    { heading: 'Module images' },
    'Add images in the layout or in "Details". They are compressed for the package (maximum: 10 MB) and named like `pictures/cat.webp` in the "Image" component.',
    { heading: 'User images' },
    'Users select a file in a browser input, and `uploads.add()` uploads it. Store the URL and show it in an "Image" component as `{photo}`.',
    { code: "const chooser = el('input', { type: 'file', accept: 'image/*', hidden: true });\nchooser.onchange = async () => {\n  const [file] = chooser.files;\n  if (file) data.photo = (await uploads.add(file)).url;\n};\nwhen.pressed('photo', () => chooser.click());" },
    { list: ['Describe images for people who can\'t see them: set "Alt text" in the layout.', 'For decoration only, use an icon in the text colour instead of an image.'] },
  ], { find: 'image photo upload file camera add show picture pictures', see: ['uploads.add', 'parts.picture', 'ui.saveFile'] }),
  tip('tip-everyone', 'Accessibility', "Some users can't see the screen, don't use a mouse or can't press small targets.", [
    'Components are accessible by default. For your own elements in a canvas:',
    { list: [
      'Use a `button`, not a `div`, for anything that can be pressed. It also works with the keyboard.',
      'Give icon-only buttons an `aria-label` with their action.',
      'On a phone, press targets need at least 40 by 40 pixels.',
      "Don't convey information by colour alone. Add text or a symbol.",
      '`animate()` respects reduced motion. For your own animations, check `reduced()`.',
      'Use `say()` to announce changes that screen reader users would miss.',
    ] },
  ], { find: 'accessibility a11y screen reader keyboard blind contrast touch everyone people', see: ['say', 'button', 'reduced', 'part.focus'] }),
];
