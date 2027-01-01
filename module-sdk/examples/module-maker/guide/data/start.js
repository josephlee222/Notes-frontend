// To read first: how a module works, and how one is made here.
const topic = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  topic('how-it-works', 'How a module works', 'A small app inside Notes: screens that people see, data that it remembers, and what happens on a press.', [
    'You make those three here, each on a page of its own:',
    { table: { head: ['Page', 'What you do there'], rows: [
      ['Layout', 'Put parts on the screens: texts, buttons, lists, pictures.'],
      ['Logic', 'Say what happens, with blocks or with code.'],
      ['Words', 'Give the texts in other languages.'],
      ['Details', 'The name and the icon, where it shows, its data, its files.'],
    ] } },
    '"Try it" runs it with made-up notes. "Pack" makes a file that Notes can install.',
    { heading: 'Where it can show' },
    { list: ['As [a page](places.page) in the menu of the app.', 'As [a block](places.block) in the text of a note.', 'As [a panel](places.panel) beside a note.', 'In [the menu of a note](places.action), to do something with it.'] },
    'One module may have all four. They share the data and the code.',
    { heading: 'What it can\'t do' },
    'A module runs in a closed box. It reaches notes and the app only through the commands here, and only if the person allows it. See [what doesn\'t work](sandbox).',
  ], { find: 'begin introduction overview what is basics', see: ['first-module', 'screens-parts-data', 'permission-how'] }),

  topic('first-module', 'Your first module', 'A counter for glasses of water, in seven steps.', [
    { steps: [
      'Press "Blank" on the first page, and call it Water.',
      'Make the data. In Details, under Data, add `glasses`, a number that begins with 0 every day, and `goal`, a number that begins with 8.',
      'Show it. In Layout add a text, `{glasses} of {goal} glasses`, and a progress bar: how far is `glasses`, out of `goal`.',
      'Put a button under it. Its text is "One more glass" and its name `add`.',
      'Say what it does. In Logic take the block "when … is pressed", choose `add`, and put "change glasses by 1" in it.',
      'Try it. Press the button in the preview: the text and the bar follow by themselves.',
      'Pack it. Notes asks you whether to install it, and then it stands in the menu of the app.',
    ] },
    { heading: 'The same in code' },
    'If you prefer to write, this is all of step five:',
    { code: "when.pressed('add', () => {\n  data.glasses += 1;\n  if (data.glasses === data.goal) toast('Goal reached!');\n});" },
    { tip: 'Your real notes never change here.' },
  ], { find: 'tutorial begin example step by step hello world counter learn', see: ['when.pressed', 'data', 'sums-in-texts', 'try-and-pack'] }),

  topic('describe-it', 'Describe it to an AI app', 'Say what you want, and an AI app such as Claude writes the module.', [
    { heading: 'A new one' },
    { steps: [
      'Press "Describe it" on the first page and say what it should do.',
      'Press "Copy the request" and paste it into the AI app.',
      'Copy the whole answer and paste it here.',
      'Try what came of it. "Open it" makes it one of your modules.',
    ] },
    { heading: 'Change one' },
    'Press the name of an open module, then "Change it with an AI app…". The request has the whole module, but no pictures. You see the changes before you apply them, and can undo them.',
    { heading: 'When it isn\'t right' },
    { list: [
      'Press "Copy what is wrong", paste it into the same chat, and the new answer here.',
      'Was the answer cut off? "Ask for the rest" works the same way.',
    ] },
    { tip: 'Nothing is sent from here. The AI app gets only what you paste.' },
  ], { find: 'ai chatgpt claude gemini copilot prompt generate assistant artificial intelligence llm', see: ['first-module', 'try-and-pack', 'blocks-and-code'] }),

  topic('screens-parts-data', 'Screens, parts and data', 'A screen shows parts. Parts show data. When the data changes, what shows it follows.', [
    { heading: 'Screens' },
    'A module begins with its first screen. Buttons and lists can open others: set "Opens screen", or use `go()`. The way back comes by itself.',
    'What you bring along is `given` on the next screen: when a list of books opens the screen `book`, `{given.title}` is the title of the one that was pressed.',
    { heading: 'Parts' },
    'Everything on a screen is [a part](the-parts), with a name for blocks and code. Some hold others: rows, cards, lists.',
    { heading: 'Data' },
    'What the module remembers, by name. A field keeps what is typed in its data, and a text shows data in `{…}`. All of it is saved and shown by itself.',
    { list: ['[Kinds of data](data-kinds): numbers, texts, days, lists.', '[Where it is kept](data-places): for each person, in the note, or only while it is open.'] },
  ], { find: 'navigation page component state bind', see: ['go', 'given', 'data', 'the-parts', 'lists-of-things'] }),

  topic('sums-in-texts', 'Sums in texts', 'In the layout, `{…}` in a text is worked out: `{glasses} of {goal}` shows "3 of 8".', [
    { heading: 'What can stand in it' },
    { table: { head: ['You write', 'What it is'], rows: [
      ['`{goal}`', 'Data, by its name'],
      ['`{goal - glasses}`', 'A sum, with `+`, `-`, `*`, `/` and `%`. Something divided by 0 is 0.'],
      ['`{book.title}`', 'A field of a thing'],
      ['`{week[0]}`', 'The first in a list. `{week.length}` is how many there are.'],
      ['`{round(average(week), 1)}`', 'Any of the [functions](sums)'],
      ['`{glasses < goal ? \'Go on\' : \'Done\'}`', 'One thing or another'],
      ['`{\'Hello \' + name}`', 'Texts stand in single quotes'],
    ] } },
    { heading: 'Yes or no' },
    '"Show only when" and "Only those that" take a sum that is yes or no, without the brackets:',
    { table: { head: ['You write', 'Yes when'], rows: [
      ['`glasses < goal`', 'It is smaller. There are also `<=`, `>`, `>=`, `=` and `!=`.'],
      ['`not done`', 'It is no, 0 or empty'],
      ['`done and pages > 100`', 'Both are so. With `or`, one is enough.'],
      ['`title contains search`', 'The text has the other one in it'],
    ] } },
    { heading: 'Names that are always there' },
    { list: [
      'In a list: `{title}`, a field of the thing, `item`, the thing itself, and `{index}`, its place from 0.',
      '`given`: what was brought along to this screen.',
      '`note`: the note beside a panel, or the one whose menu it was.',
    ] },
    'For a bracket that is only a bracket, write it twice: `{{` and `}}`.',
    'Numbers and days are written the way the language does: `1234.5` shows as 1,234.5.',
    { tip: 'These sums aren\'t JavaScript. In code it is `data.glasses`, with the same functions.' },
  ], { find: 'expression formula template brackets curly calculate condition interpolation variable text placeholder', see: ['sums', 'if', 't', 'data-kinds'] }),

  topic('lists-of-things', 'Lists of things', 'A list part draws what is in it once for each thing in a list.', [
    { steps: [
      'Make data of the kind "List of things", say `books`, with the fields `title` (a text) and `done` (yes or no).',
      'Put a list on the screen and choose `books` as the list.',
      'Put a checkbox in it. Its text is `{title}`, and it keeps it in `item.done`.',
      'Put an icon button beside it, called `remove`.',
    ] },
    'What is pressed in a list also says which thing it was, and its place:',
    { code: "when.pressed('remove', (book, index) => {\n  data.books.splice(index, 1);\n  toast('{title} was deleted', { title: book.title, undo: () => data.books.splice(index, 0, book) });\n});" },
    { heading: 'Good to know' },
    { list: [
      '"Only those that", "In order of" and "At most" change only what is shown. `index` is the place in the whole list.',
      'When a line opens a screen, `given()` is its thing there. Changing it changes the list.',
      'Each thing has an `id`. Keep that when you want to remember one, not its place.',
    ] },
  ], { find: 'repeat loop row table records array items render each delete remove todo tasks', see: ['parts.list', 'when.pressed', 'sorted', 'where', 'data-kinds'] }),

  topic('blocks-and-code', 'Blocks and code', 'Say what happens with blocks or with JavaScript. Each screen has its own, and there are shared functions for all.', [
    { heading: 'Blocks' },
    'Each stack begins with a "when": a button is pressed, the screen opens, a new day begins. What is under it runs from top to bottom. Without a "when" nothing runs.',
    { heading: 'Code' },
    'The same commands, written. Blocks become code like this, too. Press "Code" to look at it.',
    { code: "import { data, toast, when } from './kit.js';\n\nwhen.pressed('add', () => {\n  data.glasses += 1;\n});" },
    'What you use from this guide stands in the first line. The editor adds it as you type.',
    { heading: 'From one to the other' },
    'Switch to code at any time, and back to blocks. What no block can say stays code, in a block of its own.',
    'For one line of code you don\'t need to switch: there is a block for code, too.',
    { heading: 'What takes a while' },
    'Notes are on the server, so they take a moment. In code, wait with `await`, in a function that is `async`:',
    { code: "when.pressed('count', async () => {\n  const { total } = await notes.list({ label: 'Books' });\n  data.books = total;\n});" },
  ], { find: 'javascript programming async await import event blockly visual logic', see: ['when', 'code-files', 'first-module'] }),

  topic('code-files', 'Code files', 'Each screen has a file with its code. You can add shared functions and files of your own.', [
    { table: { head: ['File', 'What it is for', 'When it runs'], rows: [
      ['`main.js`', 'The screen called `main`. Each screen with code has one.', 'Once, when the module starts'],
      ['`shared.js`', 'Functions for several screens', 'Once, before the others'],
      ['`week.js`', 'Any file that you add', 'When another one imports it'],
      ['`style.css`', 'Your own look for a free area', 'With the page'],
    ] } },
    'Code on its own runs once at the start, also that of a screen that isn\'t open yet. For later there is `when`, and for each time a screen opens `when.opens()`.',
    { tip: 'At the top of a file there is no data yet, no parts, no note and no language. Only make functions and say `when` there. What should happen at the start goes in `when.opens(() => { … })`.' },
    { heading: 'Shared functions' },
    'In `shared.js`, put `export` before what the others may use:',
    { code: "export function addGlass(many = 1) {\n  data.glasses += many;\n  if (data.glasses >= data.goal) toast('Goal reached!');\n}" },
    'Then bring it in where you need it:',
    { code: "import { addGlass } from './shared.js';\n\nwhen.pressed('add', () => addGlass());", kind: 'text' },
    { heading: 'What each place runs' },
    'A page, a block, a panel and a menu action each start on their own, with the code of their screens and `shared.js`. They don\'t see each other\'s `let`: use `data` for that.',
    { heading: 'In the package' },
    'The maker writes the rest: `page.html` and `page.js` start a place, `project.js` is the layout, `words.js` the translations, and `kit.js` all that is in this guide.',
  ], { find: 'import export module file run start order lifecycle shared function css style library', see: ['when.opens', 'blocks-and-code', 'start', 'outside-files'] }),

  topic('own-parts', 'Your own parts', 'Keep a part with all it does, and put it into any of your modules.', [
    { heading: 'Save one' },
    { steps: [
      'Select it: a button, or a card with what is in it.',
      'Press "Save as your own part" under the screen, or on a phone at the end of its settings.',
      'Look at what goes along, and give it a name.',
    ] },
    'What happens on a press or a change goes along, and the data, shared functions, screens and pictures it uses. It is a copy: changes in the module don\'t reach it. Saving under the same name replaces it.',
    { heading: 'Put one in' },
    'In the list of parts, under "Yours", press it or drag it onto the screen. One undo takes out all that came with it.',
    { heading: 'When a name is there already' },
    { list: [
      'Parts, functions and screens get a new one, in blocks and code too: `add` becomes `add2`.',
      'About data you are asked: "Use what is here" shares `count`, "Keep it apart" makes `count2`.',
    ] },
    'A part with code can go onto a screen with blocks. You are asked before those become code.',
    { tip: 'Only you have your parts, on all your devices.' },
  ], { find: 'reuse library save copy template snippet favorite', see: ['screens-parts-data', 'the-parts', 'blocks-and-code', 'from-others'] }),

  topic('from-others', 'From others here', 'Modules and parts that people on this server share.', [
    { heading: 'Take one' },
    { steps: [
      'Press "From others here" on the first page, or "Find parts from others" in the list of parts.',
      'Press one and try it. It runs with made-up notes.',
      'For a copy of your own, press "Start with this", or "Add to yours" for a part.',
    ] },
    { heading: 'Share one' },
    'Choose "Share with others here" in its menu. What may be private shows first, such as websites and pictures.',
    { list: [
      'After a change, share it again.',
      '"Stop sharing" takes it out. Copies of others stay.',
      'Your name is shown with it.',
    ] },
    { tip: 'Something that shouldn\'t be there? "Report" in its menu tells the admins.' },
  ], { find: 'gallery community publish download exchange template unshare abuse', see: ['own-parts', 'own-notes', 'try-and-pack', 'gallery'] }),

  topic('try-and-pack', 'Try it and pack it', 'The preview runs it with made-up notes. Packing makes a file that Notes can install.', [
    { heading: 'Try it' },
    { list: [
      'The preview starts again a moment after each change.',
      'Under it you can [watch it run](watch-it-run).',
      'Try it in each language, in dark, and with no notes at all.',
      'It can read [your own notes](own-notes), too.',
      'The preview can\'t reach websites, and nothing calls a webhook there. Both work once installed.',
    ] },
    { heading: 'Pack it' },
    { list: [
      'Notes says what the module may do. Then save the file, or install it right away.',
      'Packing again raises the version by one, so that Notes takes it as an update. An update keeps the data.',
      'The project goes into the file, so whoever gets it can open and change it here. You can switch that off.',
      'Who runs the server decides who may install modules.',
    ] },
  ], { find: 'preview debug console test run install zip export publish share version update backup', see: ['watch-it-run', 'tip-errors', 'limits-package', 'field.version'] }),

  topic('watch-it-run', 'Watch it run', 'Under the preview: what the module says, what its data is, and which blocks run.', [
    { heading: 'Messages' },
    'What `console.log()` says, what went wrong and where, and what the module asks of the app. Press one to get to its block or line.',
    { heading: 'Data' },
    'All data as it is now. What changes lights up.',
    { list: [
      'Press one to change it. The module follows, so you can look at the tenth glass without ten presses.',
      '"Start afresh" sets it back to its first value.',
      'This changes only the preview. What data starts with is set in Details.',
    ] },
    { heading: 'See it run' },
    'Switch this on, and press something in the preview.',
    { list: [
      'Blocks and lines of code light up as they run.',
      'Beside them is what came of it: "Yes" or "No" at an "if", `= 4` at changed data, `12×` at a repeat.',
      'The list under the preview says the same in words. Press a step to get to its block or line.',
      'When something runs on another screen, "Show" at the bottom leads there.',
    ] },
    { tip: 'When a button does nothing, it says so here, and "Add blocks" leads to where they go.' },
  ], { find: 'debugger trace step inspect variable value live highlight log console', see: ['try-and-pack', 'tip-errors', 'data'] }),

  topic('with-keys', 'With the keyboard', 'Everything here can be done without a mouse. These keys are for the module maker itself.', [
    { table: { head: ['Everywhere', 'What it does'], rows: [
      ['`Tab`', 'To the next thing. Among many alike, such as the parts, use the arrow keys.'],
      ['`Ctrl+Z`', 'One step back, in the whole module. `Ctrl+Y` goes forward again.'],
    ] } },
    { table: { head: ['Layout', 'On the screen in the middle, and in the outline'], rows: [
      ['`↑` `↓`', 'The part before, the part after'],
      ['`→` `←`', 'Into a card, a row or a list, and out of it'],
      ['`Enter`', 'To what can be set about the part. `Esc` goes back.'],
      ['`Alt+↑` `Alt+↓`', 'Moves the part. `Alt+→` puts it into the one before it, `Alt+←` takes it out again.'],
      ['`Ctrl+C` `Ctrl+X` `Ctrl+V`', 'Copy, cut and paste, on another screen and in another module, too'],
      ['`Ctrl+D`', 'The same part once more'],
      ['`Del`', 'Deletes it'],
    ] } },
    { table: { head: ['Blocks', 'What it does'], rows: [
      ['`T`', 'To the drawers. `→` goes into one, and `Enter` takes the block out of it.'],
      ['`↑` `↓` `→` `←`', 'From block to block, and to what is in one'],
      ['`M`', 'Moves the block: arrow keys to where it fits, `Enter` to leave it, `Esc` to take it back. With `Ctrl` they move it freely.'],
      ['`Enter`', 'Writes in a field, or opens its list'],
      ['`Ctrl+Enter`', 'The menu of the block'],
      ['`W`', 'Back to the blocks, from the drawers'],
    ] } },
    { table: { head: ['Code', 'What it does'], rows: [
      ['`Ctrl+Space`', 'Shows what can be written here'],
      ['`F8`', 'To the next thing that is wrong'],
      ['`Ctrl+F`', 'Finds and replaces'],
      ['`Ctrl+/`', 'Makes a comment of the line, and code again'],
      ['`Esc`, then `Tab`', 'Leaves the code. `Tab` alone moves the line further in.'],
    ] } },
    'In this guide, `/` goes to the search. On a Mac, use `Cmd` for `Ctrl` and `Option` for `Alt`.',
  ], { find: 'shortcut shortcuts keys hotkey mouse accessibility screen reader undo copy paste', see: ['tip-everyone', 'keys-motion'] }),
];
