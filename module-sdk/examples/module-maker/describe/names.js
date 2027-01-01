// Every name in an answer becomes one that the maker can use, wherever it stands: in the parts, in sums and in code. A part is called differently from all others, and nothing is called
// like a word that sums have already ({back}, {note}).
import { t } from '../../../kit/texts.js';
import { renameField } from '../data/fields.js';
import { withNames } from '../made/expr.js';
import { kindOf, propsOf } from '../model/catalogue.js';
import { renameInLogic } from '../model/inLogic.js';
import { allParts, fieldsOf, freeName, isName, nameFrom, renameData, renameScreen, RESERVED } from '../model/project.js';
import { renameFieldInCode } from './fieldNames.js';

const SUMS = ['sum', 'yesSum', 'list', 'data'];
const ENDS = { number: 'Number', text: 'Text', yesno: 'Yes', date: 'Day', list: 'List', records: 'List' };
const wordsOf = (name) => name.replace(/[-_$.]+/g, ' ');
/** A name that can be used in place of one that can't: 'add-trip' -> addTrip, 'back' -> backText. */
const better = (name, end, taken) => freeName(nameFrom(wordsOf(name), '') || (isName(name + end) ? name + end : nameFrom(`${wordsOf(name)} ${end}`, end.toLowerCase())), taken);
/** (One with brackets or quotes in it stands in no code.) */
const isSayable = (name) => /^[\p{L}\p{N}_$][\p{L}\p{N}_$ .:/-]{0,60}$/u.test(name);

/** fn(part, the list that it is drawn for each thing of) */
const mapParts = (parts, fn, around = null) => parts.map((part) => ({ ...fn(part, around), ...(part.parts && { parts: mapParts(part.parts, fn, kindOf(part.type).repeats ? part : around) }) }));
const inParts = (project, fn) => ({ ...project, screens: Object.fromEntries(Object.entries(project.screens).map(([name, s]) => [name, { ...s, parts: mapParts(s.parts, fn) }])) });
/** Other names in the sums that are about the things of a list, and only there: fn(name, list), or nothing where it stays. */
function inLists(project, fn) {
  const change = (part, around) => {
    const props = { ...part.props };
    for (const prop of propsOf(part.type)) {
      const list = prop.key === 'only' && kindOf(part.type).repeats ? part : around;
      const v = props[prop.key];
      if (!list || typeof v !== 'string') continue;
      const put = (sum) => withNames(sum, (name) => fn(name, list));
      if (SUMS.includes(prop.kind)) props[prop.key] = put(v);
      else if (prop.kind !== 'choice') props[prop.key] = v.replace(/\{([^{}]*)\}/g, (_, sum) => `{${put(sum)}}`);
    }
    return { ...part, props };
  };
  return inParts(project, change);
}

/** Screens: their names are those of files. */
function goodScreens(project, fresh, told) {
  let now = project;
  const names = fresh.map((name) => {
    if (isName(name) && !RESERVED.includes(name)) return name;
    const plain = nameFrom(wordsOf(name), '');
    const files = Object.keys(now.files).map((file) => file.replace(/\.js$/, ''));
    const to = freeName(plain && !RESERVED.includes(plain) ? plain : `${nameFrom(wordsOf(name), 'own')}Screen`, [...Object.keys(now.screens), ...files, ...RESERVED]);
    now = renameScreen(now, name, to);
    told(`${name}.json`, name, to);
    return to;
  });
  return { project: now, names };
}

/** Parts: { project, called: { new name: the one that the answer has } }. Each screen knows its own by the names that it gave them, so the same name on two screens is no mistake. */
function goodParts(project, own, say) {
  const called = {};
  let now = project;
  const names = (s) => [...allParts(s.parts), ...s.bar].map(({ name }) => name);
  const taken = new Set(Object.entries(now.screens).filter(([name]) => !own.includes(name)).flatMap(([, s]) => names(s)));
  const all = new Set([...taken, ...own.flatMap((name) => names(now.screens[name]))]);
  for (const screen of own) {
    const seen = new Set();
    const renamed = [];
    const named = (part) => {
      const { name } = part;
      const isFirst = !seen.has(name);
      const isGood = isName(name);
      seen.add(name);
      if (isFirst && isGood && !taken.has(name)) {
        taken.add(name);
        return part;
      }
      const to = isGood ? freeName(name, all) : better(name, 'Part', all);
      all.add(to);
      taken.add(to);
      called[to] = name;
      if (!isFirst) say(`${screen}.json`, name, t('Two things are called “{name}”. One of them is called “{other}” now.', { name, other: to }));
      else if (isSayable(name)) renamed.push([name, to]);
      return { ...part, name: to };
    };
    const { parts, bar, ...rest } = now.screens[screen];
    const screens = { ...now.screens, [screen]: { ...rest, parts: mapParts(parts, named), bar: bar.map(named) } };
    const logic = { ...now.logic };
    for (const [from, to] of renamed) for (const file of isName(from) ? [screen] : [screen, 'shared']) if (logic[file]) logic[file] = renameInLogic(logic[file], 'PART', from, to);
    now = { ...now, screens, logic };
  }
  return { project: now, called };
}

/** The data, and the fields of the things in it. */
function goodData(project, told) {
  let now = project;
  for (const [name, { kind }] of Object.entries(now.data)) {
    if (isName(name)) continue;
    const to = better(name, ENDS[kind], Object.keys(now.data));
    // (In a list, {item} is the thing in it.)
    const isItems = ['item', 'index'].includes(name);
    if (isItems) now = inLists(now, (one) => (one === name ? `$${name}` : undefined));
    now = isSayable(name) ? renameData(asData(now, name, to), name, to) : { ...now, data: withKey(now.data, name, to) };
    if (isItems) now = inLists(now, (one) => (one === `$${name}` ? name : undefined));
    told('module.json', name, to);
  }
  for (const [list, { fields }] of Object.entries(now.data)) {
    for (const [name, { kind }] of Object.entries(fields || {})) {
      if (isName(name)) continue;
      const to = better(name, ENDS[kind], Object.keys(now.data[list].fields));
      now = withField(isSayable(name) ? renameField(now, list, name, to) : now, list, name, to);
      told('module.json', name, to, `${list}.${name}`);
    }
  }
  return now;
}
const withKey = (object, from, to) => Object.fromEntries(Object.entries(object).map(([name, v]) => [name === from ? to : name, v]));
/** Where a part keeps its value, for a name that no sum can read: 'my-goal'. */
const asData = (project, from, to) =>
  inParts(project, (part) => {
    const isIt = ({ kind, key }) => kind === 'data' && part.props[key] === from;
    const keys = propsOf(part.type).filter(isIt).map(({ key }) => [key, to]);
    return keys.length ? { ...part, props: { ...part.props, ...Object.fromEntries(keys) } } : part;
  });
/** The field has its new name in the data itself and in all code. */
function withField(project, list, from, to) {
  const inCode = (code) => (isSayable(from) ? renameFieldInCode(code, from, to) : code);
  const field = project.data[list];
  return {
    ...project,
    data: { ...project.data, [list]: { ...field, fields: withKey(field.fields, from, to), start: field.start.map((one) => withKey(one, from, to)) } },
    logic: Object.fromEntries(Object.entries(project.logic).map(([name, l]) => [name, l.use === 'code' ? { ...l, text: inCode(l.text) } : l])),
    files: Object.fromEntries(Object.entries(project.files).map(([name, text]) => [name, name.endsWith('.js') ? inCode(text) : text])),
  };
}

/**
 * { project, names, parts }: with names that can be used.
 *   names   Map of a screen's name in the answer -> what it is called now
 *   parts   { what a part is called now: its name in the answer }
 * fresh: the screens that came with the answer, the others have theirs already. say(file, where, text, level)
 */
export function withGoodNames(project, { fresh, say }) {
  const told = (file, name, to, where = name) => say(file, where, t('“{name}” means something else here, so it is called “{other}” now.', { name, other: to }), 'hint');
  const { project: named, names } = goodScreens(project, fresh, told);
  const { project: withParts, called } = goodParts(named, names, say);
  const now = goodData(withParts, told);
  // (Each thing has an id, but a sum only finds it by way of the thing.)
  const withIds = inLists(now, (name, list) => (name === 'id' && !now.data.id && fieldsOf(now, list.props.items) ? 'item.id' : undefined));
  return { project: withIds, names: new Map(fresh.map((name, i) => [name, names[i]])), parts: called };
}
