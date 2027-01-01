// To read first: how a module works, and how one is made here.
const topic = (id, title, text, body, more) => ({ id, kind: 'topic', title, code: '', text, body, ...more });

export default [
  topic('how-it-works', 'How a module works', 'A module is a small app inside Notes. It has screens that people see, data that it remembers, and something that happens when they press.', [
    'You make those three here, each on a page of its own:',
    { table: { head: ['Page', 'What you do there'], rows: [
      ['Layout', 'Put parts on the screens: texts, buttons, lists, pictures.'],
      ['Logic', 'Say what happens, with blocks or with code.'],
      ['Words', 'Give the texts in other languages.'],
      ['Details', 'The name and the icon, where it shows, its data, its files.'],
    ] } },
    'Then "Try it" runs it with made-up notes, and "Pack" makes a file out of it, which Notes can install.',
    { heading: 'Where it can show' },
    { list: ['As [a page](places.page) in the menu of the app.', 'As [a block](places.block) in the text of a note.', 'As [a panel](places.panel) beside a note.', 'In [the menu of a note](places.action), to do something with it.'] },
    'One module may have all four. They share the data and the code.',
    { heading: 'What it can\'t do' },
    'A module runs in a closed box. It reaches notes and the rest of the app only through the commands in this guide, and only when the person has allowed it. See [what doesn\'t work](sandbox) in there.',
  ], { find: 'begin introduction overview what is basics', see: ['first-module', 'screens-parts-data', 'permission-how'] }),

  topic('first-module', 'Your first module', 'A counter for glasses of water, in seven steps.', [
    { steps: [
      'Make a new, empty module. On the first page press "New module" and call it Water.',
      'Make the data. Under Details, in Data, add `glasses`: a number that begins with 0 and starts again every day. Add `goal`, a number that begins with 8.',
      'Show it. In Layout put a text on the screen and write `{glasses} of {goal} glasses`. Add a progress bar: how far is `glasses`, out of `goal`.',
      'Put a button under it. Its text is "One more glass" and its name `add`.',
      'Say what it does. In Logic take the block "when … is pressed", choose `add`, and put "change glasses by 1" in it.',
      'Try it. Press the button in the preview: the text and the bar follow by themselves.',
      'Pack it. Notes asks you whether to install it, and then it stands in the menu of the app.',
    ] },
    { heading: 'The same in code' },
    'If you prefer to write, this is all of step five:',
    { code: "when.pressed('add', () => {\n  data.glasses += 1;\n  if (data.glasses === data.goal) toast('Goal reached!');\n});" },
    { tip: 'Nothing here can break your notes. The preview never changes them.' },
  ], { find: 'tutorial begin example step by step hello world counter learn', see: ['when.pressed', 'data', 'sums-in-texts', 'try-and-pack'] }),

  topic('describe-it', 'Describe it to an AI app', 'Say what you want, and an AI app such as Claude writes the module. You see it run before you keep it.', [
    { heading: 'A new one' },
    { steps: [
      'Press "Describe it" on the first page, and write what the module should do.',
      'Press "Copy the request". It also tells the AI app how modules are made here.',
      'Paste it into the AI app, and copy the whole answer.',
      'Paste the answer here and try what came of it. "Open it" makes it one of your modules.',
    ] },
    { heading: 'Change one' },
    'Press the name of an open module, then "Change it with an AI app…". The whole module goes into the request, without its pictures. You see what the answer changes before you apply it, and can undo it in one step.',
    { heading: 'When it isn\'t right' },
    { list: [
      '"Copy what is wrong" copies what the AI app has to put right. Paste it into the same chat, and the new answer here.',
      'When an answer was cut off, "Ask for the rest" gets you the rest in the same way.',
    ] },
    { tip: 'Nothing is sent from here. Only what you paste into an AI app goes there.' },
  ], { find: 'ai chatgpt claude gemini copilot prompt generate assistant artificial intelligence llm', see: ['first-module', 'try-and-pack', 'blocks-and-code'] }),

  topic('screens-parts-data', 'Screens, parts and data', 'A screen shows parts. Parts show data. When the data changes, what shows it follows.', [
    { heading: 'Screens' },
    'A module begins with its first screen. A button or a list can open another one, with "Opens screen" in the layout or with `go()`. The way back is there by itself.',
    'What you bring along is `given` on the next screen: a list of books that opens the screen `book` brings the book that was pressed, and `{given.title}` shows its title there.',
    { heading: 'Parts' },
    'Everything on a screen is [a part](the-parts). Each has a name, which blocks and code use. Some hold others: a row, a card, a list.',
    { heading: 'Data' },
    'Data is what the module remembers, by name. A field keeps what is typed in its data, and a text shows data in `{…}`. You never have to say "save" or "draw again".',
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
      'In a list, the fields of the thing by their names, and `item` for the thing itself: `{title}` or `{item.title}`. `{index}` is its place, from 0.',
      '`given`: what was brought along to this screen.',
      '`note`: the note beside a panel, or the one whose menu it was.',
    ] },
    'For a bracket that is only a bracket, write it twice: `{{` and `}}`.',
    'Numbers and days are written the way the language does: `1234.5` shows as 1,234.5.',
    { tip: 'These sums aren\'t JavaScript. In code, write `data.glasses` and use the same functions there.' },
  ], { find: 'expression formula template brackets curly calculate condition interpolation variable text placeholder', see: ['sums', 'if', 't', 'data-kinds'] }),

  topic('lists-of-things', 'Lists of things', 'A list part draws what is in it once for each thing in a list.', [
    { steps: [
      'Make data of the kind "List of things", say `books`, with the fields `title` (a text) and `done` (yes or no).',
      'Put a list on the screen and choose `books` as the list.',
      'Put a checkbox in it. Its text is `{title}`, and it keeps it in `item.done`.',
      'Put an icon button beside it, called `remove`.',
    ] },
    'In code and in blocks, whatever is pressed in a list also says which thing it was, and its place:',
    { code: "when.pressed('remove', (book, index) => {\n  data.books.splice(index, 1);\n  toast('{title} was deleted', { title: book.title, undo: () => data.books.splice(index, 0, book) });\n});" },
    { heading: 'Good to know' },
    { list: [
      '"Only those that", "In order of" and "At most" change what is shown, not the list itself. `index` is the place in the whole list.',
      'When the whole line opens a screen, `given()` is the thing there. Change it, and the list has the change.',
      'Each thing has an `id`. Keep that when you want to remember one, not its place.',
    ] },
  ], { find: 'repeat loop row table records array items render each delete remove todo tasks', see: ['parts.list', 'when.pressed', 'sorted', 'where', 'data-kinds'] }),

  topic('blocks-and-code', 'Blocks and code', 'What happens is said with blocks that you put together, or with JavaScript. Each screen has its own, and there are shared functions for all of them.', [
    { heading: 'Blocks' },
    'Each stack begins with a "when": when a button is pressed, when the screen opens, when a new day begins. What is under it is done from top to bottom. Stacks without a "when" do nothing.',
    { heading: 'Code' },
    'The same commands, written. Blocks become code like this, too. Press "Code" to look at it.',
    { code: "import { data, toast, when } from './kit.js';\n\nwhen.pressed('add', () => {\n  data.glasses += 1;\n});" },
    'Everything you use from this guide stands in the first line. The editor adds it while you type.',
    { heading: 'From one to the other' },
    'You can go on in code from blocks at any time, and turn code into blocks again. What no block can say stays code, in a block for that.',
    'For one line of code you don\'t need to switch: there is a block for code, too.',
    { heading: 'What takes a while' },
    'Notes are on the server, so asking for them takes a moment. In code that is what `await` is for, and the function around it is then `async`:',
    { code: "when.pressed('count', async () => {\n  const { total } = await notes.list({ label: 'Books' });\n  data.books = total;\n});" },
  ], { find: 'javascript programming async await import event blockly visual logic', see: ['when', 'code-files', 'first-module'] }),

  topic('code-files', 'Code files', 'Each screen has a file with its code. There can be one with shared functions, and more of your own.', [
    { table: { head: ['File', 'What it is for', 'When it runs'], rows: [
      ['`main.js`', 'The screen called `main`. Each screen with code has one.', 'Once, when the module starts'],
      ['`shared.js`', 'Functions for several screens', 'Once, before the others'],
      ['`week.js`', 'Any file that you add', 'When another one imports it'],
      ['`style.css`', 'Your own look for a free area', 'With the page'],
    ] } },
    'So code on its own runs once at the start, also that of a screen that isn\'t open yet. What should happen later stands in something of `when`. What should happen each time a screen opens stands in `when.opens()`.',
    { tip: 'At the top of a file nothing is there yet: no data, no parts on the page, no note, no language. Only make functions and say `when` there. What should happen right at the start goes in `when.opens(() => { … })`.' },
    { heading: 'Shared functions' },
    'In `shared.js`, put `export` before what the others may use:',
    { code: "export function addGlass(many = 1) {\n  data.glasses += many;\n  if (data.glasses >= data.goal) toast('Goal reached!');\n}" },
    'Then bring it in where you need it:',
    { code: "import { addGlass } from './shared.js';\n\nwhen.pressed('add', () => addGlass());", kind: 'text' },
    { heading: 'What each place runs' },
    'A page, a block, a panel and a menu action each start on their own, with the code of their screens and `shared.js`. What one of them puts in a `let` the others don\'t see. Use `data` for that.',
    { heading: 'In the package' },
    'The maker writes the rest: `page.html` and `page.js` start a place, `project.js` has the layout, `words.js` the translations, and `kit.js` is all that this guide is about.',
  ], { find: 'import export module file run start order lifecycle shared function css style library', see: ['when.opens', 'blocks-and-code', 'start', 'outside-files'] }),

  topic('own-parts', 'Your own parts', 'A part that you made once can be kept with all it does, and put into any of your modules.', [
    { heading: 'Save one' },
    { steps: [
      'Select it on the screen: a button, or a card with all that is in it.',
      'Press "Save as your own part" in the bar under the screen. On a phone it is at the end of what can be set.',
      'Look at what goes along, and give it a name.',
    ] },
    'It takes along what happens when it is pressed or changed, and the data, the shared functions, the screens and the pictures that it uses. It is a copy: what you change in the module later doesn\'t change it. Save it again under the same name, and it is replaced.',
    { heading: 'Put one in' },
    'Your parts come first in the list of parts, under "Yours". Press one, or drag it onto the screen. One step back takes out all that came with it.',
    { heading: 'When a name is there already' },
    { list: [
      'Parts, functions and screens get a new one, in the blocks and in the code, too: `add` becomes `add2`.',
      'About data you are asked. With "Use what is here" both work with the same `count`, with "Keep it apart" the new one gets `count2`.',
    ] },
    'A part that was made with code can go onto a screen with blocks. You are asked before those blocks have to become code.',
    { tip: 'Your parts are kept like your modules: for you alone, on all your devices.' },
  ], { find: 'reuse library save copy template snippet favorite', see: ['screens-parts-data', 'the-parts', 'blocks-and-code', 'from-others'] }),

  topic('from-others', 'From others here', 'Modules and parts that people on this server share. Take a copy of theirs, and share yours.', [
    { heading: 'Take one' },
    { steps: [
      'Press "From others here" on the first page, or "Find parts from others" in the list of parts.',
      'Press one of them. It runs with made-up notes, so try it.',
      'Press "Start with this", or "Add to yours" for a part. The copy is yours to change.',
    ] },
    { heading: 'Share one' },
    'Choose "Share with others here" in the menu of a module or a part. What may be private in it shows first, such as names, websites and pictures.',
    { list: [
      'Changed something? Share it again in the same way.',
      '"Stop sharing" takes it out. Copies that others made stay with them.',
      'Your name is shown with it.',
    ] },
    { tip: 'Is something there that shouldn\'t be? "Report" in its menu tells the admins.' },
  ], { find: 'gallery community publish download exchange template unshare abuse', see: ['own-parts', 'own-notes', 'try-and-pack', 'gallery'] }),

  topic('try-and-pack', 'Try it and pack it', 'The preview runs the real module with made-up notes. Packing makes a file that Notes can install.', [
    { heading: 'Try it' },
    { list: [
      'The preview starts again a moment after each change.',
      'Under it you can [watch it run](watch-it-run): its messages, its data, and which blocks run.',
      'Try it in each language, in dark, and with no notes at all.',
      'It can read [your own notes](own-notes), too.',
      'Websites can\'t be reached from the preview, and nothing calls a webhook there. Both work once the module is installed.',
    ] },
    { heading: 'Pack it' },
    { list: [
      'Notes first says what the module will be allowed to do. Then you save the file, or install it right away.',
      'When you pack again, the version goes up by one, so that Notes takes it as an update. An update keeps the data.',
      'The project goes into the file. Whoever gets it can open it here and change it. You can switch that off.',
      'Who runs the server decides who may install modules.',
    ] },
  ], { find: 'preview debug console test run install zip export publish share version update backup', see: ['watch-it-run', 'tip-errors', 'limits-package', 'field.version'] }),

  topic('watch-it-run', 'Watch it run', 'Under the preview you see what the module says, what its data is at the moment, and which blocks run.', [
    { heading: 'Messages' },
    'What `console.log()` says, what went wrong and where, and what the module asked of the app. Press one to get to its block or its line.',
    { heading: 'Data' },
    'Each piece of data as it is now. What changes lights up for a moment.',
    { list: [
      'Press one to change it, and the module follows as if it had done that itself. So you can look at the tenth glass without pressing ten times.',
      '"Start afresh" gives it back what it starts with.',
      'This only changes what is in the preview. What the data starts with is set in Details.',
    ] },
    { heading: 'See it run' },
    'Switch this on, and press something in the preview.',
    { list: [
      'The blocks light up one after the other as they run, and so do lines of code.',
      'Beside them stands what came of it: "Yes" or "No" at an "if", `= 4` where data was changed, `12×` where something was repeated.',
      'The list under the preview says the same in words. Press a step to get to its block or its line.',
      'When something runs on another screen, a word at the bottom says where, and "Show" leads there.',
    ] },
    { tip: 'Does nothing happen when you press a button? Then it says so here, and "Add blocks" leads to where they go.' },
  ], { find: 'debugger trace step inspect variable value live highlight log console', see: ['try-and-pack', 'tip-errors', 'data'] }),

  topic('with-keys', 'With the keyboard', 'Everything here can be done without a mouse. These keys are for the module maker itself.', [
    { table: { head: ['Everywhere', 'What it does'], rows: [
      ['`Tab`', 'Goes on to the next thing. Among many alike, such as the parts, the arrow keys go from one to the next.'],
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
      ['`M`', 'Moves the block: the arrow keys go to the places where it fits, `Enter` leaves it there, `Esc` takes it back. With `Ctrl` they move it freely.'],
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
    'In this guide, `/` goes to the search. On a Mac, `Cmd` stands for `Ctrl` and `Option` for `Alt`.',
  ], { find: 'shortcut shortcuts keys hotkey mouse accessibility screen reader undo copy paste', see: ['tip-everyone', 'keys-motion'] }),
];
