// What the blocks of "Notes" become. All of these ask the app, so the code waits for them.
import { quote } from '../../model/print.js';
import { ANY, fieldOfType, listOf, NOTE, NUMBER, TEXT } from '../types.js';
import { around, ATOM, bare, inside, isName, memberOf, object, value } from './tools.js';

const isNothing = (v) => v.literal === '';
/** Lines that do something with a note: fn(its id, the note). One that has to be looked for first may not be there. */
function withNote(w, block, fn) {
  const v = w.value(block, 'NOTE');
  if (v.steady || (!v.maybe && isName(v))) return fn(memberOf({ ...v, maybe: false }, 'id'), { ...v, maybe: false });
  const name = w.fresh('found');
  return [`const ${name} = ${v.code};`, ...around(`if (${name})`, [fn(`${name}.id`, value(name, v.type))].flat(), true)];
}
const MARKS = { pin: 'pinned: true', unpin: 'pinned: false', archive: 'archived: true', unarchive: 'archived: false', forget: 'reminder_at: null' };
const listed = (w, block, pairs) => w.wait(block, `${w.kit('notes')}.list(${object(pairs)})`, ANY, 'list');
/** What is asked of the notes: only what was filled in. */
const wanted = (w, block, inputs) => inputs.map(([name, input]) => [name, w.value(block, input)]).filter(([, v]) => !isNothing(v)).map(([name, v]) => [name, v.code]);
const update = (w, block, id, fields) => `${w.wait(block, `${w.kit('notes')}.update(${id}, ${fields})`).code};`;

export const NOTES = {
  note_new(w, block) {
    const label = w.value(block, 'LABEL');
    const fields = [...wanted(w, block, [['title', 'TITLE'], ['content', 'TEXT']]), ...(isNothing(label) ? [] : [['tags', `[${label.code}]${label.literal ? '' : '.filter(Boolean)'}`]])];
    const made = w.wait(block, `${w.kit('notes')}.create(${object(fields)})`).code;
    if (!w.choice(block, 'THEN')) return `${made};`;
    const name = w.fresh('made');
    if (w.choice(block, 'THEN') === 'keep') {
      w.give('made', { code: name, type: NOTE });
      return `const ${name} = ${made};`;
    }
    return [`const ${name} = ${made};`, `${w.wait(block, `${w.kit('ui')}.openNote(${name}.id)`).code};`];
  },
  notes_find: (w, block) => value(`(${listed(w, block, [...wanted(w, block, [['label', 'LABEL'], ['query', 'QUERY']]), ['limit', '200']]).code}).notes`, listOf(NOTE)),
  notes_count: (w, block) => value(`(${listed(w, block, [...wanted(w, block, [['label', 'LABEL']]), ['limit', '1']]).code}).total`, NUMBER),
  note_beside: (w) => w.noteBeside(),
  note_get(w, block) {
    const what = w.choice(block, 'WHAT');
    const v = w.value(block, 'NOTE');
    const type = fieldOfType(NOTE, what) || ANY;
    // (Only the note beside has its text with it, and one that was just asked for.)
    if (what !== 'content' || v.whole) return value(memberOf(v, what), type, ATOM, { maybe: v.maybe });
    return value(`(${w.wait(block, `${w.kit('notes')}.get(${memberOf(v, 'id')})`).code}).content`, type);
  },
  note_open: (w, block) => withNote(w, block, (id) => `${w.wait(block, `${w.kit('ui')}.openNote(${id})`).code};`),
  note_set: (w, block) => withNote(w, block, (id) => update(w, block, id, object([[w.choice(block, 'WHAT'), w.value(block, 'VALUE').code]]))),
  note_append: (w, block) => withNote(w, block, (id, note) => {
    const whole = note.whole ? note.code : w.wait(block, `${w.kit('notes')}.get(${id})`).code;
    const one = w.small('one');
    const text = w.atOnce(() => w.value(block, 'TEXT'));
    return `${w.wait(block, `${w.kit('notes')}.change(${whole}, (${one}) => ({ content: [${one}.content, ${text.code}].filter(Boolean).join('\\n') }))`).code};`;
  }),
  note_label: (w, block) => withNote(w, block, (id) => `${w.wait(block, `${w.kit('notes')}.updateMany([${id}], { ${w.choice(block, 'HOW')}: [${w.value(block, 'LABEL').code}] })`).code};`),
  note_mark: (w, block) => withNote(w, block, (id) => update(w, block, id, `{ ${MARKS[w.choice(block, 'HOW')]} }`)),
  note_color: (w, block) => withNote(w, block, (id) => update(w, block, id, `{ color: ${w.choice(block, 'COLOR') ? quote(w.choice(block, 'COLOR')) : 'null'} }`)),
  note_remind: (w, block) => withNote(w, block, (id) => {
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(w.field(block, 'TIME')) ? w.field(block, 'TIME') : '09:00';
    const day = w.value(block, 'DAY');
    const at = typeof day.literal === 'string' ? quote(`${day.literal}T${time}`) : `\`\${${bare(day.code)}}T${time}\``;
    return update(w, block, id, `{ reminder_at: new Date(${at}).toISOString() }`);
  }),
  labels_all(w, block) {
    const all = w.wait(block, `${w.kit('labels')}.list()`, ANY, 'list');
    return value(`${inside(all, ATOM)}.map((one) => one.name)`, listOf(TEXT));
  },
  block_text: (w) => value(`${w.kit('context')}().code`, TEXT),
  set_block_text: (w, block) => `${w.wait(block, `${w.kit('block')}.update(${w.value(block, 'TEXT').code})`).code};`,
};
