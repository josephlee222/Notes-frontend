// What there is to take in each category, as Blockly makes it into blocks: each with something sensible in its gaps, out of the project itself. Pure data, so that it can
// be tested: what is offered here always makes code that works.
import { language, t } from '../../../kit/texts.js';
import { kindOf } from '../model/catalogue.js';
import { allParts, placeOfScreen } from '../model/project.js';
import { argsOf, blockOf, BLOCKS, CATEGORIES, writtenIn } from './catalogue.js';
import { dataChoices, fieldChoices, firstOf, lookChoices, partChoices, propChoices, screenChoices } from './choices.js';
import { functionsOf } from './functions.js';
import { ITEM, num, txt, wrd, yes } from './list/make.js';
import { ANY, givenOf, itemOf, typeOfData } from './types.js';

const dataBlock = (name) => ({ type: 'data', fields: { DATA: name } });
const LIST = (items = 2) => ({ type: 'list', extraState: { items } });
/** A value that goes with a kind: 0 for a number, today for a day. */
export const startFor = (kind) => ({ number: num(0), yesno: yes(), date: { type: 'today' }, day: { type: 'today' }, list: LIST(0), records: LIST(0), thing: ITEM, choice: txt(), label: txt(), picture: txt(), options: LIST() })[kind] || txt();

/** The thing that it is about here: the one that was pressed in a list, or the one that this screen was opened for. */
const theThing = ({ project, name }) => (project.screens[name] && !allParts(project.screens[name].parts).some(({ type }) => kindOf(type).repeats || type === 'notes') && givenOf(project, name) !== ANY ? { type: 'given' } : ITEM);

/** What '#list' and the others stand for here. fields: what the block that it is in has chosen. */
function found(what, { project, name }, fields) {
  const firstData = (...kinds) => firstOf(dataChoices(project, kinds.length ? kinds : undefined));
  const list = () => (firstData('records') || firstData('list') ? dataBlock(firstData('records') || firstData('list')) : LIST());
  switch (what) {
    case '#list':
      return list();
    case '#things':
      return firstData('records') ? dataBlock(firstData('records')) : list();
    case '#numbers': {
      const numbers = dataChoices(project, ['list']).find(({ value }) => typeOfData(project.data[value]).of.kind === 'number');
      return numbers ? dataBlock(numbers.value) : firstData('list') ? dataBlock(firstData('list')) : LIST();
    }
    case '#item':
      return theThing({ project, name });
    case '#note':
      return ['panel', 'action'].includes(placeOfScreen(project, name)) ? { type: 'note_beside' } : theThing({ project, name });
    case '#kind':
      return startFor(project.data[fields.DATA]?.kind);
    case '#of':
      return startFor(typeOfData(project.data[fields.DATA]).of?.kind);
    case '#field': {
      const type = typeOfData(project.data[fields.DATA || firstData('records')]).of?.fields?.[fields.FIELD];
      return type ? startFor(type.kind) : txt();
    }
    case '#prop': {
      const kind = propChoices(project, fields.PART).find((p) => p.value === fields.PROP)?.kind;
      return !kind || kind === 'text' ? wrd() : startFor(kind);
    }
    case '#any':
      return firstData() ? dataBlock(firstData()) : txt();
    case '#tomorrow':
      return { type: 'add_days' };
    default:
      return txt();
  }
}

/** A button rather than the card around it. */
const firstPart = (parts) => parts.find(({ kind }) => /button/i.test(kind || ''))?.value || firstOf(parts);
/** What a field has at first. */
function firstFor(arg, at, fields) {
  const { project, name } = at;
  switch (arg.pick) {
    case 'part':
      return firstPart(partChoices(project, name, arg.of));
    case 'screen':
      return firstOf(screenChoices(project), name);
    case 'data':
      return (arg.of || [undefined]).map((kind) => firstOf(dataChoices(project, kind && [kind]))).find(Boolean) || '';
    case 'field': {
      const from = fields.DATA || firstOf(dataChoices(project, ['records']));
      return firstOf(fieldChoices(typeOfData(project.data[from]).of, arg.of)) || firstOf(fieldChoices(typeOfData(project.data[from]).of));
    }
    case 'name':
      return 'item';
    case 'function':
      return functionsAt(at)[0]?.name || '';
    case 'prop':
      return firstOf(propChoices(project, fields.PART));
    case 'look':
      return firstOf(lookChoices(project, fields.PART));
    default:
      return arg.options ? arg.options[0][0] : (arg.start ?? '');
  }
}
/** The functions that can be used on a screen: its own first, then the shared ones. */
export function functionsAt({ project, name }) {
  const own = functionsOf(project, name);
  return name === 'shared' ? own : [...own, ...functionsOf(project, 'shared').filter((fn) => !own.some((one) => one.name === fn.name)).map((fn) => ({ ...fn, shared: true }))];
}

/** Words that end up in the module are in its language, where that is known: also those that a block starts with. */
function inLanguage(saved, at) {
  if (at.project.language !== language()) return saved;
  const fields = { ...saved.fields };
  for (const { field } of writtenIn(blockOf(saved.type))) if (fields[field]) fields[field] = t(fields[field]);
  const inputs = saved.inputs && Object.fromEntries(Object.entries(saved.inputs).map(([name, input]) => [name, Object.fromEntries(Object.entries(input).map(([as, inner]) => [as, inLanguage(inner, at)]))]));
  return { ...saved, ...(saved.fields && { fields }), ...(inputs && { inputs }) };
}
/** A block with all that it starts with, as Blockly saves it. at: { project, name }; fields: what is chosen already. */
export const newBlock = (type, at, more) => inLanguage(inEnglish(type, at, more), at);
function inEnglish(type, at, { fields: given = {}, extraState, inputs = {} } = {}) {
  const known = blockOf(type);
  const fields = {};
  // (In this order: what is changed of a part depends on the part.)
  const order = (a) => ({ part: 0, data: 0 })[a.pick] ?? 1;
  for (const arg of argsOf(known).filter((a) => a.field).sort((a, b) => order(a) - order(b))) fields[arg.field] = given[arg.field] ?? firstFor(arg, at, fields);
  const block = { type, fields: { ...given, ...fields } };
  const rooms = {};
  const fill = (arg) => {
    const start = typeof arg.start === 'string' ? found(arg.start, at, fields) : arg.start;
    return start && { [arg.real || start.type === 'list' ? 'block' : 'shadow']: start.inputs ? start : inEnglish(start.type, at, start) };
  };
  for (const arg of argsOf(known)) if (arg.input && fill(arg)) rooms[arg.input] = fill(arg);
  const extra = { ...grownAtFirst(known, at, fields), ...extraState };
  for (const [input, start] of Object.entries(roomsFor(known, extra, at, fields))) rooms[input] = { shadow: inEnglish(start.type, at, start) };
  Object.assign(rooms, inputs);
  return { ...block, ...(Object.keys(rooms).length && { inputs: rooms }), ...(Object.keys(extra).length && { extraState: extra }) };
}
/** What a block that grows has at first. */
function grownAtFirst({ grows }, at, fields) {
  if (grows === 'items') return { items: 2 };
  if (grows === 'fields') return { fields: Object.keys(at.project.data[fields.DATA]?.fields || {}) };
  const inputs = grows === 'given' ? inputsOf(at, fields.NAME) : [];
  if (inputs.length) return { inputs };
  return {};
}
/** What stands at first in the rooms that came by growing: { ITEM0: … } */
export function roomsFor({ grows, items }, extra, at, fields) {
  if (grows === 'items') return Object.fromEntries(Array.from({ length: extra.items ?? 2 }, (_, i) => [`ITEM${i}`, items]));
  if (grows === 'fields') {
    const types = typeOfData(at.project.data[fields.DATA]).of?.fields || {};
    return Object.fromEntries((extra.fields || []).map((name) => [`FIELD_${name}`, types[name]?.kind === 'yesno' ? yes('false') : startFor(types[name]?.kind)]));
  }
  if (grows === 'given') return Object.fromEntries(inputsOf(at, fields.NAME).map((_, i) => [`ARG${i}`, num(0)]));
  return {};
}
const inputsOf = (at, name) => functionsAt(at).find((fn) => fn.name === name)?.inputs || [];

const block = (type, at, more) => ({ kind: 'block', ...newBlock(type, at, more) });
const label = (text) => ({ kind: 'label', text });

/** Blocks that go well together, behind the single ones. */
const TOGETHER = {
  ask_yes: (at) => block('if', at, { inputs: { IF0: { block: inEnglish('ask_yes', at, { fields: { LOOK: 'danger' }, inputs: { TITLE: { shadow: wrd('Delete this?') }, OK: { shadow: wrd('Delete') } } }) } } }),
  notes_count: (at) => block('for_each', at, { inputs: { LIST: { block: inEnglish('notes_find', at) } } }),
};

/** What is in a category: [{ kind: 'label' | 'button' | 'block', … }]. at: { project, name, names }; names: those that the blocks of this screen keep something under, as 'before'. */
export function contentsOf(id, at) {
  const { project } = at;
  const category = CATEGORIES.find((c) => c.id === id);
  const all = [];
  if (id === 'data') {
    for (const { value } of dataChoices(project)) all.push({ kind: 'block', ...dataBlock(value) });
    all.push({ kind: 'button', text: t('New data…'), does: 'newData' });
  }
  for (const { type, heading, ...rest } of category.blocks) {
    if (type === 'data' || !fitsIn(type, at, rest)) continue;
    if (heading) all.push(label(t(heading)));
    if (type === 'run' || type === 'result') {
      const some = functionsAt(at).filter((fn) => type === 'run' || fn.gives);
      if (type === 'run' && some.length) all.push(label(t('Your own blocks')));
      all.push(...some.map((fn) => block(type, at, { fields: { NAME: fn.name }, extraState: { inputs: fn.inputs } })));
      continue;
    }
    // (What was kept as “before” is there to take as just that.)
    if (type === 'name' && at.names?.length) all.push(...at.names.map((one) => block(type, at, { fields: { USE: one } })));
    else all.push(block(type, at));
    if (TOGETHER[type]) all.push(TOGETHER[type](at));
  }
  return all;
}
/** Whether a block is of any use here: without a second screen there is nowhere to go, and a panel is only closed where it is one. */
function fitsIn(type, { project, name }, { args = [] }) {
  const place = name === 'shared' ? null : placeOfScreen(project, name);
  if (['when_note_change', 'note_beside'].includes(type)) return !place || ['panel', 'action'].includes(place);
  if (type === 'close') return !place || ['panel', 'action'].includes(place);
  if (['block_text', 'set_block_text'].includes(type)) return !place || place === 'block';
  if (type === 'when_opens') return !!place;
  // (Few modules have a timer, tabs or a board: what is about those comes with them.)
  const rare = args.find((a) => a.pick === 'part' && ['done', 'moved', 'timer', 'tab'].includes(a.of));
  if (rare) return partChoices(project, name, rare.of).length > 0;
  // (Blocks about lists are of no use as long as there is none.)
  const need = args.find((a) => a.pick === 'data' && a.of && !a.of.some((kind) => ['number', 'yesno'].includes(kind)));
  return !need || dataChoices(project, need.of).length > 0 || ['add_value', 'add_thing'].includes(type);
}

const plain = (text) => String(text || '').toLowerCase();
/** The blocks that a search finds: those with the word in what they say first, then those that are about it. */
export function searched(text, at) {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const ranked = BLOCKS.filter((b) => b.type !== 'data' && fitsIn(b.type, at, b)).map((b) => {
    const says = plain([t(b.text), ...(b.more || []).map(([more]) => t(more)), ...argsOf(b).flatMap((a) => (a.options || []).map(([, name]) => t(name)))].join(' ').replace(/%\d/g, ''));
    const about = plain(`${t(b.about)} ${b.find || ''} ${b.type.replace(/_/g, ' ')} ${b.text} ${t(CATEGORIES.find((c) => c.id === b.category).name)}`);
    const rank = words.every((word) => says.includes(word)) ? (words.some((word) => new RegExp(`(?:^|[^\\p{L}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(says)) ? 0 : 1) : words.every((word) => says.includes(word) || about.includes(word)) ? 2 : 9;
    return { b, rank };
  });
  const data = dataChoices(at.project).filter(({ value }) => words.every((word) => plain(value).includes(word))).map(({ value }) => ({ kind: 'block', ...dataBlock(value) }));
  const own = functionsAt(at).filter((fn) => words.every((word) => plain(fn.name).includes(word))).map((fn) => block('run', at, { fields: { NAME: fn.name }, extraState: { inputs: fn.inputs } }));
  const rest = ranked.filter((r) => r.rank < 9).sort((a, b) => a.rank - b.rank).map(({ b }) => b).filter((b) => !['run', 'result'].includes(b.type) || functionsAt(at).length);
  return [...data, ...own, ...rest.slice(0, 24).map((b) => block(b.type, at))];
}
/** What `item` is where the blocks of this screen run, if any part of it is in a list: for the names that are offered. */
export const itemHere = ({ project, name }) => partChoices(project, name, 'used').map(({ value }) => value && itemOf(project, value)).find(Boolean) || ANY;
