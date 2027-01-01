// A small guide and a small project, for the tests of this folder.
import { addData, addScreen, newPart, newProject, putPart, setLogic } from '../model/project.js';

const entry = (id, kind, code, text, more = {}) => ({ id, kind, code, text, chapter: 'try', ...more });
export const GUIDE = {
  ENTRIES: [
    entry('sums', 'topic', undefined, 'Sums in texts.'),
    entry('when', 'value', 'when', 'Says what happens, and when.'),
    entry('when.pressed', 'command', 'when.pressed(part, fn)', 'Runs when a part is pressed.'),
    entry('when.edited', 'command', 'when.edited(part, fn)', 'Runs when something is filled in.'),
    entry('when.opens', 'command', 'when.opens(screen, fn)', 'Runs when a screen opens.'),
    entry('when.changes', 'command', 'when.changes(name, fn)', 'Runs when data changed.'),
    entry('part', 'command', 'part(name)', 'Finds a part.'),
    entry('part.hide', 'command', 'part(name).hide()', 'Hides a part. It takes no room then.'),
    entry('part.value', 'value', 'part(name).value', 'What is filled in.'),
    entry('data', 'value', 'data', 'All data by name.'),
    entry('reset', 'command', 'reset(name)', 'Data is as at first again.'),
    entry('go', 'command', 'go(screen, given)', 'Opens another screen.'),
    entry('given', 'command', 'given()', 'What go() brought along.'),
    entry('screen', 'command', 'screen()', 'The name of the screen.'),
    entry('toast', 'command', 'toast(text, options)', 'Shows a short message.', { params: [{ name: 'text', type: 'text', text: 'The words.', needed: true }] }),
    entry('tell', 'command', 'tell(title, text)', 'Says something in a window.'),
    entry('ask', 'command', 'ask(title, options)', 'Asks for a line of text.'),
    entry('confirm', 'command', 'confirm(title, options)', 'Asks whether to go on.'),
    entry('copyText', 'command', 'copyText(text)', 'Copies a text.'),
    entry('t', 'command', 't(text, values)', 'The translation of a text.'),
    entry('find', 'command', 'find(list, field, value)', 'The first thing whose field is this.'),
    entry('notes', 'value', 'notes', "The person's notes."),
    entry('notes.create', 'method', 'await notes.create(fields)', 'Makes a new note. The person sees it at once.', {
      permission: 'notes.write',
      params: [{ name: 'title', type: 'text', text: 'The title.', of: 'fields' }, { name: 'content', type: 'text', text: 'The text.', of: 'fields' }],
      gives: { type: 'a note', text: 'The new note.', fields: [{ name: 'id', type: 'text', text: 'Its id.' }, { name: 'title', type: 'text', text: 'Its title.' }] },
      example: "const note = await notes.create({ title: 'Shopping' });",
    }),
    entry('notes.list', 'method', 'await notes.list(query)', 'Finds notes, newest first.', { permission: 'notes.read' }),
  ],
};

export function sample() {
  let p = newProject({ name: 'Books' });
  ({ project: p } = addData(p, 'glasses', { kind: 'number' }));
  ({ project: p } = addData(p, 'goal', { kind: 'number', start: 8 }));
  ({ project: p } = addData(p, 'draft', { kind: 'text' }));
  ({ project: p } = addData(p, 'week', { kind: 'list' }));
  ({ project: p } = addData(p, 'books', { kind: 'records', fields: { title: { kind: 'text' }, pages: { kind: 'number' }, done: { kind: 'yesno' } } }));
  ({ project: p } = addScreen(p, 'page', 'Book'));
  for (const [type, props, name, inside] of [['heading', { text: 'Books' }, 'heading'], ['textField', { data: 'draft' }, 'title'], ['button', { text: 'Add' }, 'add'], ['list', { items: 'books' }, 'list'], ['button', { text: 'Remove' }, 'remove', 'list'], ['checkbox', { data: 'item.done' }, 'done', 'list']]) p = putPart(p, { ...newPart(p, type, props), name }, { screen: 'main', inside });
  p = { ...p, screens: { ...p.screens, main: { ...p.screens.main, bar: [{ name: 'about', icon: null, label: 'About' }] } } };
  return setLogic(p, 'shared', { use: 'code', text: 'export const clear = () => {};\n' });
}
