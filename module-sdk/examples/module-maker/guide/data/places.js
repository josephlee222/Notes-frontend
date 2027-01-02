// Where a module can show (module.json: slots).
export default [
  {
    id: 'places.page', kind: 'field', auto: false, title: 'Page', code: 'page', text: 'A separate page, opened from the app menu.', find: 'app full screen sidebar navigation slot',
    body: [
      'The app bar shows the title, search and buttons of the screen. From the second screen on, it has a back button. The back button of a phone also works.',
      { list: ['On a computer, screens have a readable width, or the full width with "Wide page".', 'Leaving the page closes it. It opens again on its first screen, and stored data is kept.'] },
      { code: '{ "type": "page", "entry": "page.html" }', kind: 'json' },
    ],
    see: ['bar', 'go', 'when.opens'],
  },
  {
    id: 'places.block', kind: 'field', title: 'Note block', code: 'codeblock', text: 'Part of the note text, like an image. Users add it from the "Insert" menu.', find: 'code fence embed inline widget slot markdown picture put',
    body: [
      'In the text, it is a code block: the block name follows the three backticks, and the data is below it:',
      { code: '```water\nglasses: 3\ngoal: 8\n```', kind: 'text' },
      { list: [
        'Data stored [in the note](data-places) is this text, the same for every reader. Data stored per user differs.',
        'A note can contain several blocks. Each has its own data in the note.',
        'A new block contains the data stored in the note, or the name of the module if there is none. For other text, set "Default content" in "Details". A block without text isn\'t shown.',
        'In a view-only note, `context().editable` is `false`, and components with data stored in the note are greyed out.',
        'The block is as tall as its content, up to 2,400 pixels. Avoid content that scrolls or is as tall as the screen.',
        'It has no app bar: the title and buttons of the screen appear at the top of the block.',
        'If a note has many blocks, only the visible ones run. A block that was out of view may restart.',
      ] },
      { code: '{ "type": "codeblock", "title": "Water", "language": "water", "template": "glasses: 0", "entry": "block.html" }', kind: 'json' },
    ],
    see: ['block', 'context', 'data-places'],
  },
  {
    id: 'places.panel', kind: 'field', title: 'Side panel', code: 'panel', text: 'Opens beside the note from the note menu. On a phone, it covers the note.', find: 'side sidebar drawer slot beside',
    body: [
      '`note()` is the note beside the panel, and `{note.title}` its title. `when.noteChange()` runs when its text changes or another note opens.',
      { list: ['`back()` on the first screen and `ui.close()` close the panel.', "Locked notes have no side panel: their menu doesn't show modules."] },
      { code: '{ "type": "panel", "title": "Word count", "entry": "panel.html" }', kind: 'json' },
    ],
    see: ['note', 'when.noteChange', 'ui.close'],
  },
  {
    id: 'places.action', kind: 'field', title: 'Note menu', code: 'note_action', text: 'Runs an action on a note from its menu, directly or after showing a dialog.', find: 'command context menu dialog slot quick ask window',
    body: [
      'If the screen has components, they are shown in a dialog. If not, only the code runs, and a dialog opens only for `ask()` or `confirm()`, or for a screen with `go()`:',
      { code: 'when.opens(async () => {\n  await notes.change(note(), (now) => ({ content: `${now.content}\\n\\n${dateText(today())}` }));\n  toast(\'Date added\');\n});' },
      { list: [
        'The note is already loaded in `when.opens()`, including its text.',
        'Without components, the action ends when its functions finish. A dialog stays open until `ui.close()` or until the user closes it.',
        'Confirm the result with `toast()`. In a dialog, use `ui.toast()` before `ui.close()`: the message stays after the dialog closes.',
        "Opening another page doesn't require a press here.",
        "To start with the cursor in a field, call `part('name').focus()` in `when.opens()`.",
      ] },
      { code: '{ "type": "note_action", "title": "Add the date", "entry": "action.html" }', kind: 'json' },
    ],
    see: ['ui.close', 'toast', 'ui.toast', 'when.opens', 'note', 'notes.change'],
  },
];
