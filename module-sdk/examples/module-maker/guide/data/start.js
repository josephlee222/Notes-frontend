// To read first: how a module works, and how one is made here.
const topic = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  topic('how-it-works', 'Module overview', 'A module is a small app inside Cloud Notepad, made of screens, variables and logic.', [
    'The module maker has four tabs:',
    { table: { head: ['Tab', 'Purpose'], rows: [
      ['Layout', 'Build screens from components: text, buttons, lists, images.'],
      ['Logic', 'Define actions with blocks or code.'],
      ['Translations', 'Translate the text of the module.'],
      ['Details', 'Set the name, icon, placement, variables and files.'],
    ] } },
    '"Preview" runs the module with sample notes. "Export" creates an installable package.',
    { heading: 'Placement' },
    { list: ['[Page](places.page): opened from the app menu', '[Note block](places.block): in the text of a note', '[Side panel](places.panel): beside a note', '[Note menu](places.action): an action for a note'] },
    'A module can use all four. They share variables and code.',
    { heading: 'Limitations' },
    "Modules run in a sandbox. They access notes and the app only through the methods in this guide and with the user's permission. See [Limitations](sandbox).",
  ], { find: 'begin introduction overview what is basics how works', see: ['first-module', 'screens-parts-data', 'permission-how'] }),

  topic('first-module', 'First module', 'Create a water counter in seven steps.', [
    { steps: [
      'Press "Blank" on the home page and enter the name Water.',
      'Create two number variables in "Details": `glasses` (default value 0, "Reset daily" on) and `goal` (default value 8).',
      'Add two components in "Layout": "Text" with `{glasses} of {goal} glasses`, and "Progress" with the value `glasses` and the maximum `goal`.',
      'Add a "Button" with the text "Add glass" and the component name `add`.',
      'Add the block "when … is pressed" in "Logic", select `add`, and attach "change glasses by 1" below it.',
      'Press the button in the preview. The text and the progress bar update automatically.',
      'Press "Export", then install the module. It appears in the app menu.',
    ] },
    { heading: 'Code' },
    'Step 5 in code, with a message when the goal is reached:',
    { code: "when.pressed('add', () => {\n  data.glasses += 1;\n  if (data.glasses === data.goal) toast('Goal reached!');\n});" },
    { tip: 'The preview never changes your notes.' },
  ], { find: 'tutorial begin example step by step hello world counter learn', see: ['when.pressed', 'data', 'sums-in-texts', 'try-and-pack'] }),

  topic('describe-it', 'Create with AI', 'Create a module from a description with an AI app such as Claude.', [
    { heading: 'New module' },
    { steps: [
      'Press "Create with AI" on the home page and enter a description.',
      'Press "Copy prompt" and paste the prompt into the AI app.',
      'Paste the full response into the module maker.',
      'Check the preview, then press "Create module".',
    ] },
    { heading: 'Edit with AI' },
    'Press the name of an open module, then "Edit with AI…". The prompt contains the whole module, except images. The changes are shown before you apply them and can be undone.',
    { heading: 'Fix issues' },
    { list: [
      'Press "Copy issues", paste them into the same chat, then paste the new response into the module maker.',
      'If the response is incomplete, use "Copy follow-up prompt" the same way.',
    ] },
    { tip: 'Nothing is sent automatically. The AI app receives only what you paste.' },
  ], { find: 'ai chatgpt claude gemini copilot prompt generate assistant artificial intelligence llm describe request answer', see: ['first-module', 'try-and-pack', 'blocks-and-code'] }),

  topic('screens-parts-data', 'Screens, components and variables', 'Screens contain components, which show variables and update when they change.', [
    { heading: 'Screens' },
    'A module starts on its first screen. Buttons and lists open other screens with "Open screen" or `go()`. The back button is added automatically.',
    'The value passed to a screen is available there as `given`. When a list of books opens the screen `book`, `{given.title}` is the title of the pressed book.',
    { heading: 'Components' },
    'Each [component](the-parts) has a name for blocks and code. Rows, cards and lists contain other components.',
    { heading: 'Variables' },
    'Variables are named values, saved automatically. Input components write to them, and text shows them with `{…}`.',
    { list: ['[Data types](data-kinds): number, text, date, list and others', '[Storage](data-places): per user, per note or temporary'] },
  ], { find: 'navigation page component state bind parts data', see: ['go', 'given', 'data', 'the-parts', 'lists-of-things'] }),

  topic('sums-in-texts', 'Formulas in text', 'Text in the layout can contain formulas in `{…}`: `{glasses} of {goal}` shows "3 of 8".', [
    { heading: 'Supported values' },
    { table: { head: ['Syntax', 'Description'], rows: [
      ['`{goal}`', 'Variable'],
      ['`{goal - glasses}`', 'Calculation with `+`, `-`, `*`, `/` and `%` (division by 0 returns 0)'],
      ['`{book.title}`', 'Field of a record'],
      ['`{week[0]}`', 'First item of a list (`{week.length}`: number of items)'],
      ['`{round(average(week), 1)}`', 'Any [function](sums)'],
      ['`{glasses < goal ? \'Go on\' : \'Done\'}`', 'Conditional value'],
      ['`{\'Hello \' + name}`', 'Joined text, in single quotes'],
    ] } },
    { heading: 'Conditions' },
    '"Visible if" and "Filter" use a condition without curly brackets:',
    { table: { head: ['Syntax', 'Yes if'], rows: [
      ['`glasses < goal`', 'First value less than second (also: `<=`, `>`, `>=`, `=`, `!=`)'],
      ['`not done`', 'Value is no, 0 or empty'],
      ['`done and pages > 100`', 'Both conditions met (`or`: one is enough)'],
      ['`title contains search`', 'Text contains the other text'],
    ] } },
    { heading: 'Built-in names' },
    { list: [
      'In a list: `{title}` (a field of the item), `item` (the item) and `{index}` (its index, starting at 0)',
      '`given`: value passed to this screen',
      '`note`: current note, in a side panel or note menu',
    ] },
    'To show a curly bracket as text, type it twice: `{{` and `}}`.',
    "Numbers and dates use the format of the user's language: `1234.5` shows as 1,234.5.",
    { tip: "Formulas aren't JavaScript. In code, use `data.glasses` and the same functions." },
  ], { find: 'expression formula template brackets curly calculate condition interpolation variable text placeholder sums texts', see: ['sums', 'if', 't', 'data-kinds'] }),

  topic('lists-of-things', 'List items', 'The "List" component repeats its components for each item of a list.', [
    { steps: [
      'Create a "Records" variable named `books` with the fields `title` (Text) and `done` (Yes/No).',
      'Add a "List" component and set "Items" to `books`.',
      'Add a "Checkbox" inside it with the label `{title}` and the variable `item.done`.',
      'Add an "Icon button" beside it with the component name `remove`.',
    ] },
    'Press events in a list receive the item and its index:',
    { code: "when.pressed('remove', (book, index) => {\n  data.books.splice(index, 1);\n  toast('{title} deleted', { title: book.title, undo: () => data.books.splice(index, 0, book) });\n});" },
    { heading: 'Behaviour' },
    { list: [
      '"Filter", "Sort by" and "Limit" affect only the display. `index` is the index in the full list.',
      'On a screen opened from a list, `given()` returns the item. Changing it changes the list.',
      'Each record has an `id`. Store it, not the index, to refer to the record later.',
    ] },
  ], { find: 'repeat loop row table records array items render each delete remove todo tasks things part', see: ['parts.list', 'when.pressed', 'sorted', 'where', 'data-kinds'] }),

  topic('blocks-and-code', 'Blocks and code', 'Build the logic of each screen with blocks or JavaScript. Shared functions are available on all screens.', [
    { heading: 'Blocks' },
    'Each stack starts with an event block, such as "when … is pressed". The blocks below it run from top to bottom. Blocks without an event don\'t run.',
    { heading: 'Code' },
    'Code can do the same as blocks, which generate code like this. Press "Code" to view it.',
    { code: "import { data, toast, when } from './kit.js';\n\nwhen.pressed('add', () => {\n  data.glasses += 1;\n});" },
    'The first line imports what the code uses. The editor adds imports automatically.',
    { heading: 'Convert blocks and code' },
    'Convert between blocks and code at any time. Code without a matching block stays in a "code" block.',
    'For a single line of code, use a "code" block instead of converting.',
    { heading: 'Asynchronous methods' },
    'Methods for notes wait for the server. In code, call them with `await` in an `async` function:',
    { code: "when.pressed('count', async () => {\n  const { total } = await notes.list({ label: 'Books' });\n  data.books = total;\n});" },
  ], { find: 'javascript programming async await import event blockly visual logic convert switch', see: ['when', 'code-files', 'first-module'] }),

  topic('code-files', 'Code files', 'Each screen has its own code file. You can add shared functions and more files.', [
    { table: { head: ['File', 'Purpose', 'Runs'], rows: [
      ['`main.js`', 'Code of the screen `main` (one file per screen with code)', 'Once, when the module starts'],
      ['`shared.js`', 'Functions used by several screens', 'Once, before other files'],
      ['`week.js`', 'Additional file', 'When imported by another file'],
      ['`style.css`', 'Custom styles for a canvas', 'When the page loads'],
    ] } },
    "Top-level code runs once at startup, even for screens that aren't open. Use `when` for events, and `when.opens()` for code that runs each time the screen opens.",
    { tip: "Variables, components, the current note and the language aren't available in top-level code. Only define functions and `when` events there. Put startup code in `when.opens(() => { … })`." },
    { heading: 'Shared functions' },
    'Add `export` to everything in `shared.js` that other files use:',
    { code: "export function addGlass(many = 1) {\n  data.glasses += many;\n  if (data.glasses >= data.goal) toast('Goal reached!');\n}" },
    'Then import it where needed:',
    { code: "import { addGlass } from './shared.js';\n\nwhen.pressed('add', () => addGlass());", kind: 'text' },
    { heading: 'Code per placement' },
    "Each placement runs separately, with the code of its screens and `shared.js`. Placements don't share `let` variables. Use `data` to share values.",
    { heading: 'Generated files' },
    'The export adds these files: `page.html` and `page.js` start a placement, `project.js` contains the layout, `words.js` the translations, and `kit.js` the module API.',
  ], { find: 'import export module file run start order lifecycle shared function css style library', see: ['when.opens', 'blocks-and-code', 'start', 'outside-files'] }),

  topic('own-parts', 'My components', 'Save components with their actions and reuse them in any module.', [
    { heading: 'Save component' },
    { steps: [
      'Select a component. A card includes its content.',
      'Press "Save component" below the screen, or at the end of the properties on a phone.',
      'Check the list under "Included" and enter a name.',
    ] },
    "The saved copy includes the component's actions and the variables, shared functions, screens and images it uses. Later changes in the module don't affect it. Saving under the same name replaces it.",
    { heading: 'Insert component' },
    'Press a component under "My components" or drag it onto the screen. One undo removes everything added with it.',
    { heading: 'Name conflicts' },
    { list: [
      'Components, functions and screens are renamed, also in blocks and code: `add` becomes `add2`.',
      'For variables, choose "Use existing variables" (shares `count`) or "Create new variables" (creates `count2`).',
    ] },
    'If a component requires code, the blocks of the screen are converted to code, after confirmation.',
    { tip: 'Your components are private and available on all your devices.' },
  ], { find: 'reuse library save copy template snippet favorite own parts', see: ['screens-parts-data', 'the-parts', 'blocks-and-code', 'from-others'] }),

  topic('from-others', 'Gallery', 'Modules and components shared by users of this server.', [
    { heading: 'Copy from gallery' },
    { steps: [
      'Press "Gallery" on the home page, or "Browse gallery" in the component list.',
      'Select an item to preview it with sample notes.',
      'Press "Use as template" for a module, or "Add to My components" for a component.',
    ] },
    { heading: 'Share to gallery' },
    'Select "Share…" in the menu of a module or component. Content that may be private, such as websites and images, is shown first.',
    { list: [
      'Share again to publish changes.',
      '"Stop sharing" removes the item. Existing copies aren\'t affected.',
      'Your name is shown with the item.',
    ] },
    { tip: 'Report inappropriate content to the admins with "Report…" in the item menu.' },
  ], { find: 'gallery community publish download exchange template unshare abuse others share', see: ['own-parts', 'own-notes', 'try-and-pack', 'gallery'] }),

  topic('try-and-pack', 'Preview and export', 'Preview the module with sample notes, then export it as a package.', [
    { heading: 'Preview' },
    { list: [
      'The preview restarts shortly after each change.',
      'Use the [debug tools](watch-it-run) below the preview.',
      'Test each language, the dark theme and the module without notes.',
      'The preview can also read [your notes](own-notes).',
      "Website requests don't work in the preview, only in the installed module.",
    ] },
    { heading: 'Export' },
    { list: [
      'The app shows the permissions of the module. Then save the package or install it.',
      'Exporting again increases the version by one and installs as an update. Updates keep stored data.',
      'Anyone with the package can open and edit the project. Turn off "Include project" to prevent this.',
      'Only admins can install modules. Other users can request it.',
    ] },
  ], { find: 'preview debug console test run install zip export publish share version update backup try pack', see: ['watch-it-run', 'tip-errors', 'limits-package', 'field.version'] }),

  topic('watch-it-run', 'Debug', 'Check console messages, variables and running blocks below the preview.', [
    { heading: 'Console' },
    '`console.log()` output, errors and app requests. Press an entry to go to its block or line.',
    { heading: 'Variables' },
    'Current values of all variables. Changes are highlighted.',
    { list: [
      'Press a variable to change its value. The module updates immediately.',
      '"Reset" restores the default value.',
      'Changes affect only the preview. Default values are set in "Details".',
    ] },
    { heading: 'Trace' },
    'Turn on "Trace", then use the preview.',
    { list: [
      'Running blocks and lines of code are highlighted.',
      'Results appear beside each block: "Yes" or "No" for "if", `= 4` for a changed variable, `12×` for a loop.',
      'The list below the preview describes each step. Press a step to go to its block or line.',
      'When logic of another screen runs, press "Show" at the bottom to open it.',
    ] },
    { tip: 'If a pressed button has no logic, the list shows "No actions". Press "Add blocks" to create it.' },
  ], { find: 'debugger trace step inspect variable value live highlight log console watch run data messages', see: ['try-and-pack', 'tip-errors', 'data'] }),

  topic('with-keys', 'Keyboard shortcuts', 'Keyboard shortcuts of the module maker. Every function can be used without a mouse.', [
    { table: { head: ['General', 'Action'], rows: [
      ['`Tab`', 'Go to the next element (arrow keys: within a group, such as the component list)'],
      ['`Ctrl+Z`', 'Undo in the whole module (`Ctrl+Y`: redo)'],
    ] } },
    { table: { head: ['Layout', 'Action on the screen and in the outline'], rows: [
      ['`↑` `↓`', 'Previous component, next component'],
      ['`→` `←`', 'Enter or leave a card, row or list'],
      ['`Enter`', 'Go to the properties (`Esc`: back)'],
      ['`Alt+↑` `Alt+↓`', 'Move the component (`Alt+→`: into the previous component, `Alt+←`: out of its container)'],
      ['`Ctrl+C` `Ctrl+X` `Ctrl+V`', 'Copy, cut and paste, also between screens and modules'],
      ['`Ctrl+D`', 'Duplicate'],
      ['`Del`', 'Delete'],
    ] } },
    { table: { head: ['Blocks', 'Action'], rows: [
      ['`T`', 'Go to the block categories (`→`: open a category, `Enter`: take a block)'],
      ['`↑` `↓` `→` `←`', 'Move between blocks and their fields'],
      ['`M`', 'Move the block (arrow keys: next position, `Enter`: place, `Esc`: cancel, `Ctrl` with arrow keys: move freely)'],
      ['`Enter`', 'Edit a field or open its list'],
      ['`Ctrl+Enter`', 'Open the block menu'],
      ['`W`', 'Return from the categories to the blocks'],
    ] } },
    { table: { head: ['Code', 'Action'], rows: [
      ['`Ctrl+Space`', 'Show autocomplete'],
      ['`F8`', 'Go to the next issue'],
      ['`Ctrl+F`', 'Find and replace'],
      ['`Ctrl+/`', 'Toggle comment'],
      ['`Esc`, then `Tab`', 'Leave the editor (`Tab` alone: indent the line)'],
    ] } },
    'In this guide, `/` opens the search. On a Mac, use `Cmd` for `Ctrl` and `Option` for `Alt`.',
  ], { find: 'shortcut shortcuts keys hotkey mouse accessibility screen reader undo copy paste keyboard', see: ['tip-everyone', 'keys-motion'] }),
];
