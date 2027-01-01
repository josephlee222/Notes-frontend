// The blocks that stand at the top: each becomes a handler, when.pressed('add', () => { … }), or a function. What is under them is its lines.
import { t } from '../../../../kit/texts.js';
import { quote } from '../../model/print.js';
import { ANY, itemOf, TEXT, typeOfData, valueOf } from '../types.js';
import { indent, marked } from './tools.js';

const nothingYet = (w, block) => w.problem(block, t('Nothing happens here yet. Put blocks under it.'), 'hint');

/** when.pressed('add', (item) => { … }); names: what the function is given, in this order: [[name, type]]. */
function handler(w, block, head, names = []) {
  const { lines, waits, params } = w.fn(block.next?.block, names);
  if (!lines.length) return void (block.next?.block || nothingYet(w, block));
  return [marked(`${w.kit('when')}.${head}${waits ? 'async ' : ''}(${params.join(', ')}) => {`, block.id), ...indent(lines), '});'];
}
const withItem = (w, block) => {
  const item = itemOf(w.project, w.field(block, 'PART'));
  return item ? [['item', item], ['index', { kind: 'number' }]] : [];
};
const UNITS = { s: '', m: ' * 60', h: ' * 3600' };

export const WHEN = {
  when_pressed: (w, block) => handler(w, block, `pressed(${w.part(block)}, `, withItem(w, block)),
  when_edited: (w, block) => handler(w, block, `edited(${w.part(block)}, `, [['value', valueOf(w.project, w.field(block, 'PART'))], ...withItem(w, block)]),
  when_done: (w, block) => handler(w, block, `done(${w.part(block)}, `, withItem(w, block)),
  when_moved: (w, block) => handler(w, block, `moved(${w.part(block)}, `, [['item', itemOf(w.project, w.field(block, 'PART')) || ANY], ['value', TEXT], ['before', TEXT]]),
  when_opens(w, block) {
    if (w.isShared) w.problem(block, t('The shared functions have no screen of their own. This runs when the module opens.'), 'warning');
    return handler(w, block, w.isShared ? 'opens(' : `opens(${quote(w.file)}, `);
  },
  when_starts: (w, block) => handler(w, block, 'opens('),
  when_changes(w, block) {
    const type = typeOfData(w.project.data[w.field(block, 'DATA')]);
    return handler(w, block, `changes(${w.dataName(block)}, `, [['value', type], ['before', type]]);
  },
  when_new_day(w, block) {
    // (Once a day, in whichever place is opened first: the code of a screen is only there in its own.)
    if (!w.isShared && Object.values(w.project.places).filter(Boolean).length > 1) w.problem(block, t("On a day when another place of the module is opened first, this doesn't run. Under “Shared functions” it runs in all of them."), 'warning');
    return handler(w, block, 'newDay(', [['_', ANY], ['before', { kind: 'day' }]]);
  },
  when_every: (w, block) => handler(w, block, `every(${Math.max(Number(w.field(block, 'N')) || 1, 1)}${UNITS[w.choice(block, 'UNIT')]}, `),
  when_notes_change: (w, block) => handler(w, block, 'notesChange('),
  when_note_change: (w, block) => handler(w, block, 'noteChange('),

  function(w, block) {
    const name = w.own(w.field(block, 'NAME'), 'myBlock');
    if (w.written.has(name)) return void w.problem(block, t('There is a block “{name}” already. Give this one another name.', { name }));
    w.written.add(name);
    const names = inputNames(w, block).map((one) => [one, ANY]);
    const { lines, waits, gives } = w.fn(block.next?.block, names, true);
    if (!lines.length && !block.next?.block) nothingYet(w, block);
    w.made.push({ name, inputs: names.map(([one]) => one), gives, async: waits });
    return [marked(`${w.isShared ? 'export ' : ''}${waits ? 'async ' : ''}function ${name}(${names.map(([one]) => one).join(', ')}) {`, block.id), ...indent(lines), '}'];
  },
};
/** What a function of the person's own is given, by name. No two are the same. */
export function inputNames(w, block) {
  const names = [];
  for (let i = 0; i < Math.min(block.extraState?.inputs || 0, 9); i++) {
    const name = w.own(block.fields?.[`IN${i}`], `value${i + 1}`);
    names.push(names.includes(name) ? `${name}${i + 1}` : name);
  }
  return names;
}
