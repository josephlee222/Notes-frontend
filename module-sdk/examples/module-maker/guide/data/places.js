// Where a module can show (module.json: slots).
export default [
  {
    id: 'places.page', kind: 'field', auto: false, title: 'Page', code: 'page', text: 'A page of its own, in the menu of the app.', find: 'app full screen sidebar navigation slot',
    body: [
      'The app bar shows the title of the screen, its search and its buttons. The arrow back is there from the second screen on, and the back button of a phone does the same.',
      { list: ['On a computer a screen is as wide as is good to read. A screen can be set to use all of it.', 'The page is taken away when the person goes somewhere else, and starts again with its first screen. Data that is kept is still there.'] },
      { code: '{ "type": "page", "entry": "page.html" }', kind: 'json' },
    ],
    see: ['bar', 'go', 'when.opens'],
  },
  {
    id: 'places.block', kind: 'field', title: 'Block in a note', code: 'codeblock', text: 'A part of the text of a note, like a picture. People put it in with the Insert menu.', find: 'code fence embed inline widget slot markdown',
    body: [
      'In the text it is a code block with a word of its own behind the three backticks, and its data under that:',
      { code: '```water\nglasses: 3\ngoal: 8\n```', kind: 'text' },
      { list: [
        'Data that is kept [in the note](data-places) is that text, so everyone who reads the note sees the same. Data for each person isn\'t.',
        'There may be several in one note. Each has its own data in the note.',
        'A new block begins with the data that is kept in the note, or with the name of the module when there is none. Under Details you can set another text. A block without any text isn\'t drawn.',
        'In a note that someone only reads, `context().editable` is `false`, and parts that keep their data in the note are grey.',
        'The block is as tall as what is in it, up to 2,400 pixels. So nothing should scroll in it, and nothing be as tall as the screen.',
        'It has no app bar. A title and buttons of the screen stand over it.',
        'When many blocks are in a note, only those that are seen run. One that was out of sight may start again.',
      ] },
      { code: '{ "type": "codeblock", "title": "Water", "language": "water", "template": "glasses: 0", "entry": "block.html" }', kind: 'json' },
    ],
    see: ['block', 'context', 'data-places'],
  },
  {
    id: 'places.panel', kind: 'field', title: 'Panel beside a note', code: 'panel', text: 'Opens beside the note, from its menu. On a phone it covers the note.', find: 'side sidebar drawer slot',
    body: [
      '`note()` is the note beside it, and `{note.title}` shows its title. When its text changes, or another note is there, `when.noteChange()` runs.',
      { list: ['`back()` on the first screen and `ui.close()` close it.', 'A locked note has no panel: modules aren\'t in its menu.'] },
      { code: '{ "type": "panel", "title": "Word count", "entry": "panel.html" }', kind: 'json' },
    ],
    see: ['note', 'when.noteChange', 'ui.close'],
  },
  {
    id: 'places.action', kind: 'field', title: 'In a note\'s menu', code: 'note_action', text: 'Does something with a note, right from its menu. Or asks first, in a window.', find: 'command context menu dialog slot quick',
    body: [
      'When its screen has parts, a window opens with them. When it has none, nothing is shown, and your code does the work. A window opens only when it asks something, with `ask()` or `confirm()`, or goes to a screen with `go()`:',
      { code: 'when.opens(async () => {\n  await notes.change(note(), (now) => ({ content: `${now.content}\\n\\n${dateText(today())}` }));\n  toast(\'Date added\');\n});' },
      { list: [
        'The note is there already in `when.opens()`, with its text.',
        'Without parts it is over when your functions are done. A window stays until `ui.close()`, or until the person closes it.',
        'Say what you did with `toast()`. From a window, use `ui.toast()` before `ui.close()`: it stays when the window is gone, and `toast()` would go with it.',
        'Going to another page works here without a press.',
        'To begin with the cursor in a field, say `part(\'name\').focus()` in `when.opens()`.',
      ] },
      { code: '{ "type": "note_action", "title": "Add the date", "entry": "action.html" }', kind: 'json' },
    ],
    see: ['ui.close', 'toast', 'ui.toast', 'when.opens', 'note', 'notes.change'],
  },
];
