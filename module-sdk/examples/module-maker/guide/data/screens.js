// Parts and screens from code: what made/app.js gives.
import { gives, need, p } from './tools.js';

export default [
  {
    id: 'part', kind: 'command', group: 'Parts', code: 'part(name)', find: 'element component widget get by name layout',
    text: 'Finds a part of the layout by its name, to hide it, to change it or to read what is filled in.',
    params: [need('name', 'text', 'The name of the part. Buttons in the app bar have names, too.')],
    body: [
      'Often you don\'t need it: a part follows its data, and "Show only when" in the layout hides it. Use `part()` for all else.',
      'What you set stays until you set it again. In a list it counts for the part in every line.',
      'A name that isn\'t there is an error, which says the name.',
      'At the top of a file, `set()`, `hide()` and `disable()` work already. `value` and `node` don\'t yet.',
    ],
    gives: gives('a part', 'With these commands.', [
      p('show(), hide()', 'command', 'Show it or hide it.'),
      p('enable(), disable()', 'command', 'Whether it can be used.'),
      p('set(props)', 'command', 'Change any of its properties.'),
      p('value', 'any value', 'What is filled in.'),
      p('focus()', 'command', 'Put the cursor there.'),
      p('start(), pause(), reset()', 'command', 'Let a timer run, stand still, or begin again.'),
      p('open()', 'command', 'Open this tab.'),
      p('node', 'element', 'The element on the page.'),
      p('name', 'text', 'Its name.'),
    ]),
    example: "when.pressed('start', () => {\n  part('start').hide();\n  part('stop').show();\n});",
    see: ['part.set', 'part.show', 'part.value', 'the-parts'],
  },
  {
    id: 'part.show', kind: 'command', group: 'Parts', code: 'part(name).show()', text: 'Shows a part, whatever "Show only when" says.', find: 'visible appear unhide',
    example: "when.pressed('more', () => part('details').show());", see: ['part.hide', 'part'],
  },
  {
    id: 'part.hide', kind: 'command', group: 'Parts', code: 'part(name).hide()', text: 'Hides a part, and everything in it. It takes no room then.', find: 'invisible remove disappear',
    example: "when.pressed('close', () => part('details').hide());", see: ['part.show', 'part'],
  },
  {
    id: 'part.enable', kind: 'command', group: 'Parts', code: 'part(name).enable()', text: 'Lets a part be used again after `disable()`.', find: 'active on',
    example: "when.edited('agree', (yes) => {\n  if (yes) part('send').enable();\n  else part('send').disable();\n});", see: ['part.disable'],
  },
  {
    id: 'part.disable', kind: 'command', group: 'Parts', code: 'part(name).disable()', text: 'Shows a part in grey: it can\'t be pressed or filled in.', find: 'grey off inactive lock read only',
    example: "when.opens(() => part('send').disable());", see: ['part.enable'],
  },
  {
    id: 'part.set', kind: 'command', group: 'Parts', code: 'part(name).set(props)', find: 'change property text color look update',
    text: 'Changes properties of a part, such as its text or its look.',
    params: [need('props', 'object', 'The properties by their names in this guide, such as `{ text: \'Hello\' }`. The others stay.')],
    body: ['As in the layout, words are translated and sums in `{…}` worked out. For a sum or a list you may also give the value itself.'],
    example: "when.pressed('play', () => {\n  part('play').set({ text: 'Again', look: 'tonal' });\n});",
    see: ['the-parts', 'part'],
  },
  {
    id: 'part.value', kind: 'value', group: 'Parts', code: 'part(name).value', find: 'read input field text typed get set clear',
    text: 'What is filled in, to read or to change.',
    body: ['When it is kept in data, read it there: `data.draft`. Setting it runs `when.edited`, as if the person had done it.'],
    gives: gives('any value', 'A text, a number, or `true` and `false`. Nothing for parts that can\'t be filled in or aren\'t on the screen.'),
    example: "when.pressed('add', () => {\n  toast(part('name').value);\n  part('name').value = '';\n});",
    see: ['when.edited', 'data'],
  },
  {
    id: 'part.focus', kind: 'command', group: 'Parts', code: 'part(name).focus()', text: 'Puts the cursor in a field, or the keyboard on a button.', find: 'cursor keyboard select',
    example: "when.pressed('add', () => {\n  data.names.push(data.draft);\n  data.draft = '';\n  part('name').focus();\n});", see: ['part.value'],
  },
  {
    id: 'part.start', kind: 'command', group: 'Parts', code: 'part(name).start()', find: 'timer run begin go on resume countdown stopwatch',
    text: 'Starts a timer, or lets it go on after `pause()`.',
    body: ['Only for timers: with any other part it is an error. While the timer isn\'t on the screen, nothing happens.'],
    example: "when.pressed('begin', () => part('rest').start());", see: ['parts.timer', 'part.pause', 'part.reset', 'when.done'],
  },
  {
    id: 'part.pause', kind: 'command', group: 'Parts', code: 'part(name).pause()', text: 'Pauses a timer.', find: 'timer stop wait hold',
    example: "when.pressed('wait', () => part('rest').pause());", see: ['part.start', 'part.reset'],
  },
  {
    id: 'part.reset', kind: 'command', group: 'Parts', code: 'part(name).reset()', text: 'Sets a timer back to its start, and stops it.', find: 'timer again zero restart clear',
    example: "// Begin from the start again, at once.\nwhen.pressed('again', () => {\n  part('rest').reset();\n  part('rest').start();\n});", see: ['part.start', 'part.pause'],
  },
  {
    id: 'part.open', kind: 'command', group: 'Parts', code: 'part(name).open()', find: 'tab tabs switch show',
    text: 'Opens a tab, as if someone had pressed it.',
    body: ['The name is that of the tab, not of the tabs around it. With any other part this is an error.'],
    example: "when.pressed('next', () => part('second').open());", see: ['part', 'go'],
  },
  {
    id: 'part.node', kind: 'value', group: 'Parts', code: 'part(name).node', find: 'element dom html canvas draw area drag drop swipe pointer mouse touch',
    text: 'The element of a part on the page, to draw in yourself. Meant for the part Free area.',
    gives: gives('element', 'Or `null` while it isn\'t on the screen.'),
    example: "when.opens(() => {\n  const dot = svg('circle', { cx: 50, cy: 50, r: 40, fill: 'tomato' });\n  part('area').node.append(svg('svg', { viewBox: '0 0 100 100' }, dot));\n});",
    see: ['el', 'svg', 'parts.area'],
  },
  {
    id: 'part.name', kind: 'value', group: 'Parts', code: 'part(name).name', text: 'The name of the part, as you gave it.', gives: gives('text', 'The name.'), example: "const stars = [part('one'), part('two'), part('three')];\nstars.forEach((star, i) => {\n  when.pressed(star.name, () => (data.stars = i + 1));\n});", see: ['part'],
  },
  {
    id: 'go', kind: 'command', group: 'Screens', code: 'go(screen, given)', find: 'navigate open page route next screen pass',
    text: 'Opens another screen of the module. The app bar then has an arrow back.',
    params: [need('screen', 'text', 'The name of the screen.'), p('given', 'any value', 'What the other screen is about, such as a book. There it is `given()`, and `{given.title}` in the layout.')],
    body: ['Most parts do this without code: choose the screen under "Opens screen". A list brings along the thing that was pressed.'],
    example: "when.pressed('newBook', () => {\n  data.books.push({ title: 'New book' });\n  go('book', last(data.books));\n});",
    see: ['back', 'given', 'when.opens'],
  },
  {
    id: 'back', kind: 'command', group: 'Screens', code: 'back()', find: 'return previous close leave',
    text: 'Goes back to the screen before. On the first screen it closes a panel or a window, and does nothing on a page or in a block.',
    example: "when.pressed('save', () => {\n  toast('Saved');\n  back();\n});", see: ['go', 'ui.close'],
  },
  {
    id: 'given', kind: 'command', group: 'Screens', code: 'given()', find: 'parameter argument passed detail current item',
    text: 'What `go()` or a list brought along to this screen.',
    gives: gives('any value', 'Nothing when nothing was given. A thing out of a list is the thing itself: change it, and it is saved.'),
    example: "when.pressed('finished', () => {\n  given().done = true;\n  back();\n});", see: ['go', 'when.opens'],
  },
  {
    id: 'screen', kind: 'command', group: 'Screens', code: 'screen()', text: 'The name of the screen that shows.', gives: gives('text', 'Such as `main`.'), find: 'current page where',
    example: "when.every(60, () => {\n  if (screen() === 'main') data.time = timeText(now());\n});", see: ['go'],
  },
  {
    id: 'note', kind: 'command', group: 'Screens', code: 'note()', permission: 'notes.read', only: ['panel', 'action'], find: 'current note open beside this note',
    text: 'The note beside the panel, or the one whose menu was used, with its text.',
    gives: gives('a note', 'See [what a note holds](a-note). Nothing on a page or in a block, and before it was read.'),
    example: "when.pressed('count', () => {\n  toast('{n} words', { n: words(note().content) });\n});", see: ['when.noteChange', 'notes.change', 'a-note'],
  },
  {
    id: 'start', kind: 'command', group: 'Screens', code: 'start(project, place)', find: 'begin run main entry boot page.js',
    text: 'Starts the module. page.js, block.js, panel.js and action.js do it for you.',
    params: [need('project', 'object', 'What project.js holds: the screens, the data and the words.'), need('place', 'text', '`page`, `block`, `panel` or `action`.')],
    gives: gives('what connect() gives', 'Once the first screen is there.'),
    example: "// page.js: this is all that is in it, besides the imports of your screens.\nimport project from './project.js';\n\nstart(project, 'page');",
    see: ['code-files', 'connect'],
  },
];
