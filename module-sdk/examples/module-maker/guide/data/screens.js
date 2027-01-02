// Parts and screens from code: what made/app.js gives.
import { gives, need, p } from './tools.js';

export default [
  {
    id: 'part', kind: 'command', group: 'Components', code: 'part(name)', find: 'element component widget get by name layout part find filled',
    text: 'Returns a component by its name, to hide it, change it or read its value.',
    params: [need('name', 'text', 'Component name. App bar buttons also have names.')],
    body: [
      'Components update with their variables, and "Visible if" in the layout shows or hides them. Use `part()` for everything else.',
      'Changes stay until they are set again. In a list, they apply to the component in every item.',
      'An unknown name causes an error that contains the name.',
      "`set()`, `hide()` and `disable()` work in top-level code. `value` and `node` don't.",
    ],
    gives: gives('component', 'Methods and properties:', [
      p('show(), hide()', 'function', 'Shows or hides the component.'),
      p('enable(), disable()', 'function', 'Enables or disables the component.'),
      p('set(props)', 'function', 'Changes properties.'),
      p('value', 'any', 'Current value'),
      p('focus()', 'function', 'Moves the focus to the component.'),
      p('start(), pause(), reset()', 'function', 'Starts, pauses or resets a timer.'),
      p('open()', 'function', 'Opens the tab.'),
      p('node', 'element', 'Element on the page'),
      p('name', 'text', 'Component name'),
    ]),
    example: "when.pressed('start', () => {\n  part('start').hide();\n  part('stop').show();\n});",
    see: ['part.set', 'part.show', 'part.value', 'the-parts'],
  },
  {
    id: 'part.show', kind: 'command', group: 'Components', code: 'part(name).show()', text: 'Shows a component, regardless of "Visible if".', find: 'visible appear unhide part',
    example: "when.pressed('more', () => part('details').show());", see: ['part.hide', 'part'],
  },
  {
    id: 'part.hide', kind: 'command', group: 'Components', code: 'part(name).hide()', text: 'Hides a component and its contents. It then takes up no space.', find: 'invisible remove disappear part',
    example: "when.pressed('close', () => part('details').hide());", see: ['part.show', 'part'],
  },
  {
    id: 'part.enable', kind: 'command', group: 'Components', code: 'part(name).enable()', text: 'Enables a component after `disable()`.', find: 'active on use usable again part',
    example: "when.edited('agree', (yes) => {\n  if (yes) part('send').enable();\n  else part('send').disable();\n});", see: ['part.disable'],
  },
  {
    id: 'part.disable', kind: 'command', group: 'Components', code: 'part(name).disable()', text: "Disables a component: it is greyed out and can't be pressed or edited.", find: 'grey off inactive lock read only part',
    example: "when.opens(() => part('send').disable());", see: ['part.enable'],
  },
  {
    id: 'part.set', kind: 'command', group: 'Components', code: 'part(name).set(props)', find: 'change property text color look update part',
    text: 'Changes properties of a component, such as its text or style.',
    params: [need('props', 'object', "Properties by name, as in this guide: `{ text: 'Hello' }`. Other properties don't change.")],
    body: ['As in the layout, text is translated and formulas in `{…}` are calculated. Formulas and lists can also be passed as values.'],
    example: "when.pressed('play', () => {\n  part('play').set({ text: 'Again', look: 'tonal' });\n});",
    see: ['the-parts', 'part'],
  },
  {
    id: 'part.value', kind: 'value', group: 'Components', code: 'part(name).value', find: 'read input field text typed get set clear filled change part',
    text: 'Gets or sets the value of a component.',
    body: ['If the value is stored in a variable, read the variable: `data.draft`. Setting the value runs `when.edited`, as user input does.'],
    gives: gives('any', "Text, number, `true` or `false`. Empty if the component has no value or isn't on the screen."),
    example: "when.pressed('add', () => {\n  toast(part('name').value);\n  part('name').value = '';\n});",
    see: ['when.edited', 'data'],
  },
  {
    id: 'part.focus', kind: 'command', group: 'Components', code: 'part(name).focus()', text: 'Moves the focus to a field or button.', find: 'cursor keyboard select',
    example: "when.pressed('add', () => {\n  data.names.push(data.draft);\n  data.draft = '';\n  part('name').focus();\n});", see: ['part.value'],
  },
  {
    id: 'part.start', kind: 'command', group: 'Components', code: 'part(name).start()', find: 'timer run begin go on resume countdown stopwatch',
    text: 'Starts a timer, or resumes it after `pause()`.',
    body: ["Only for timers: other components cause an error. Has no effect while the timer isn't on the screen."],
    example: "when.pressed('begin', () => part('rest').start());", see: ['parts.timer', 'part.pause', 'part.reset', 'when.done'],
  },
  {
    id: 'part.pause', kind: 'command', group: 'Components', code: 'part(name).pause()', text: 'Pauses a timer.', find: 'timer stop wait hold',
    example: "when.pressed('wait', () => part('rest').pause());", see: ['part.start', 'part.reset'],
  },
  {
    id: 'part.reset', kind: 'command', group: 'Components', code: 'part(name).reset()', text: 'Stops a timer and resets it to its start.', find: 'timer again zero restart clear',
    example: "// Restarts the timer\nwhen.pressed('again', () => {\n  part('rest').reset();\n  part('rest').start();\n});", see: ['part.start', 'part.pause'],
  },
  {
    id: 'part.open', kind: 'command', group: 'Components', code: 'part(name).open()', find: 'tab tabs switch show',
    text: 'Opens a tab, as if it were pressed.',
    body: ['Use the name of the tab, not of the "Tabs" component around it. Other components cause an error.'],
    example: "when.pressed('next', () => part('second').open());", see: ['part', 'go'],
  },
  {
    id: 'part.node', kind: 'value', group: 'Components', code: 'part(name).node', find: 'element dom html canvas draw area drag drop swipe pointer mouse touch free page part',
    text: 'The element of a component, for custom drawing. Intended for the "Canvas" component.',
    gives: gives('element', "`null` if the component isn't on the screen"),
    example: "when.opens(() => {\n  const dot = svg('circle', { cx: 50, cy: 50, r: 40, fill: 'tomato' });\n  part('area').node.append(svg('svg', { viewBox: '0 0 100 100' }, dot));\n});",
    see: ['el', 'svg', 'parts.area'],
  },
  {
    id: 'part.name', kind: 'value', group: 'Components', code: 'part(name).name', text: 'The component name, as set in the layout.', gives: gives('text', 'Component name'), example: "const stars = [part('one'), part('two'), part('three')];\nstars.forEach((star, i) => {\n  when.pressed(star.name, () => (data.stars = i + 1));\n});", see: ['part'],
  },
  {
    id: 'go', kind: 'command', group: 'Screens', code: 'go(screen, given)', find: 'navigate open page route next screen pass another arrow',
    text: 'Opens a screen. A back button appears in the app bar.',
    params: [need('screen', 'text', 'Screen name'), p('given', 'any', 'Value to pass to the screen, such as a book. Use it there as `given()`, or `{given.title}` in the layout.')],
    body: ['Most components can do this without code: select a screen under "Open screen". Lists pass the pressed item.'],
    example: "when.pressed('newBook', () => {\n  data.books.push({ title: 'New book' });\n  go('book', last(data.books));\n});",
    see: ['back', 'given', 'when.opens'],
  },
  {
    id: 'back', kind: 'command', group: 'Screens', code: 'back()', find: 'return previous close leave',
    text: 'Opens the previous screen. On the first screen, closes the side panel or dialog. Has no effect on a page or in a note block.',
    example: "when.pressed('save', () => {\n  toast('Saved');\n  back();\n});", see: ['go', 'ui.close'],
  },
  {
    id: 'given', kind: 'command', group: 'Screens', code: 'given()', find: 'parameter argument passed detail current item brought along',
    text: 'Returns the value passed to this screen by `go()` or a list.',
    gives: gives('any', 'Empty if no value was passed. A list item is the original, not a copy: changes to it are saved.'),
    example: "when.pressed('finished', () => {\n  given().done = true;\n  back();\n});", see: ['go', 'when.opens'],
  },
  {
    id: 'screen', kind: 'command', group: 'Screens', code: 'screen()', text: 'Returns the name of the current screen.', gives: gives('text', 'Screen name, such as `main`'), find: 'current page where shows which',
    example: "when.every(60, () => {\n  if (screen() === 'main') data.time = timeText(now());\n});", see: ['go'],
  },
  {
    id: 'note', kind: 'command', group: 'Screens', code: 'note()', permission: 'notes.read', only: ['panel', 'action'], find: 'current note open beside this note menu',
    text: 'Returns the note of the side panel or note menu, including its text.',
    gives: gives('note', 'See [note fields](a-note). Empty on a page, in a note block and until the note loads.'),
    example: "when.pressed('count', () => {\n  toast('{n} words', { n: words(note().content) });\n});", see: ['when.noteChange', 'notes.change', 'a-note'],
  },
  {
    id: 'start', kind: 'command', group: 'Screens', code: 'start(project, place)', find: 'begin run main entry boot page.js',
    text: 'Starts the module. Called automatically by page.js, block.js, panel.js and action.js.',
    params: [need('project', 'object', 'Content of project.js: screens, variables and translations'), need('place', 'text', '`page`, `block`, `panel` or `action`')],
    gives: gives('object', 'Result of connect(), after the first screen opens'),
    example: "// Content of page.js, besides the imports of the screens\nimport project from './project.js';\n\nstart(project, 'page');",
    see: ['code-files', 'connect'],
  },
];
