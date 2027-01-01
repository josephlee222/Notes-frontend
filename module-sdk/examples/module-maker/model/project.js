// A project: all there is to a module that is being made, as one plain object that is never changed in place. Every function here takes a project and gives
// a new one that shares what stayed the same: so undo is only going back to an earlier one, and a screen knows at once what is different.
//
//   id, name, version, summary, author, color, icon: { name, d }
//   language    the one its words are written in; languages: the others; words: { ja: { 'Add a glass': '1杯追加' } }
//   data        { glasses: { kind, start, keep, daily?, fields? } }                       see made/data.js
//   places      { page: { title, screens: ['main'] } }                                     see PLACES in catalogue.js
//   screens     { main: { title, parts, bar: [{ name, icon, label, opens }], search, searchHint, wide } }
//   logic       { main: { use: 'blocks' | 'code', blocks, text }, shared: … }              blocks as Blockly saves them
//   files       { 'week.js': 'text' }, pictures { 'cat.webp': 'data:…' }, network: ['https://…'], asks: ['notes.read'] (besides what it is found to use)
//
// Names are what things are called everywhere: a part is 'addButton' in the layout, in blocks and in code. So renaming is a change in all of these.
import { canHold, kindOf, KINDS, PLACES, propsOf, startProps } from './catalogue.js';
import { inHoles, namesIn, renameIn, renameInText } from '../made/expr.js';
import { isInCode, renameInCode, renameInLogic, valuesInCode, valuesInLogic } from './inLogic.js';
import { COLORS, FORMAT, freeName, idFrom, isName, nameFrom, RESERVED } from './names.js';
import { asColumn, tidy } from './tidy.js';

export * from './names.js';
export { mapBlocks } from './inLogic.js';
export { tidy };

const each = (object, fn) => Object.fromEntries(Object.entries(object).map(([name, value]) => [name, fn(value, name)]));
const without = (object, key) => Object.fromEntries(Object.entries(object || {}).filter(([k]) => k !== key));
/** The same object with a key changed, in its place. */
const renamed = (object, from, to) => Object.fromEntries(Object.entries(object || {}).map(([k, v]) => [k === from ? to : k, v]));
const moved = (list, from, to) => {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
};

// ---- Making one ----

export const emptyScreen = (title = '') => ({ title, parts: [], bar: [] });
/** A new project. `more` may have any of its fields. */
export function newProject(more = {}) {
  const name = more.name || 'My module';
  return tidy({ format: FORMAT, id: idFrom(name), name, version: '1.0.0', summary: '', color: COLORS[0], icon: null, language: 'en', languages: ['ja', 'zh-Hans', 'zh-Hant'], words: {}, data: {}, places: { page: { screens: ['main'] } }, screens: { main: emptyScreen() }, logic: {}, files: {}, pictures: {}, network: [], asks: [], ...more });
}

// ---- Looking around ----

/** All parts under these, the ones inside others too. */
export const allParts = (parts = []) => parts.flatMap((part) => [part, ...allParts(part.parts)]);
export const partsOf = (project) => Object.values(project.screens).flatMap((screen) => allParts(screen.parts));
/** All names of parts and bar buttons. */
export const partNames = (project) => Object.values(project.screens).flatMap((screen) => [...allParts(screen.parts), ...screen.bar].map((part) => part.name));
export const placeOfScreen = (project, screen) => Object.keys(project.places).find((id) => project.places[id].screens.includes(screen));
export const screenOfPart = (project, name) => Object.keys(project.screens).find((id) => [...allParts(project.screens[id].parts), ...project.screens[id].bar].some((part) => part.name === name));
/** Where a part is: { screen, part, path: [the parts it is in, the outermost first], list, index }. list: the parts beside it. Null when it isn't there. */
export function findPart(project, name) {
  for (const [screen, { parts }] of Object.entries(project.screens)) {
    const found = (function look(list, path) {
      for (const [index, part] of list.entries()) {
        if (part.name === name) return { screen, part, path, list, index };
        const inside = part.parts && look(part.parts, [...path, part]);
        if (inside) return inside;
      }
      return null;
    })(parts, []);
    if (found) return found;
  }
  return null;
}
/** The list that a part is repeated for, if any: its things are `item` there. */
export const listAround = (project, name) => findPart(project, name)?.path.findLast((p) => kindOf(p.type)?.repeats) || null;
/** The fields of the things in a list of the data: { title: 'text' }, or null when it isn't one of things. `items` is a sum; its first name counts. */
export function fieldsOf(project, items) {
  const name = thingsIn(project, items);
  return name && (project.data[name].fields || {});
}
/** The name of the list of things in the sum that gives a list: 'books' of sorted(books, 'title'). Null when there is none. */
export function thingsIn(project, items) {
  const name = /[\p{L}_$][\p{L}\p{N}_$]*(?!\s*\()/u.exec(String(items || '').replace(/[\p{L}_$][\p{L}\p{N}_$]*\s*\(/gu, ''))?.[0];
  return project.data[name]?.kind === 'records' ? name : null;
}

// ---- Changing it ----

export const setFields = (project, fields) => ({ ...project, ...fields });
export const setScreen = (project, name, fields) => ({ ...project, screens: { ...project.screens, [name]: { ...project.screens[name], ...fields } } });
export const setPlace = (project, id, fields) => ({ ...project, places: { ...project.places, [id]: { ...project.places[id], ...fields } } });
export const setLogic = (project, name, fields) => ({ ...project, logic: { ...project.logic, [name]: { use: 'blocks', blocks: null, text: '', ...project.logic[name], ...fields } } });
export const setFile = (project, name, body) => ({ ...project, files: body == null ? without(project.files, name) : { ...project.files, [name]: body } });
export const renameFile = (project, from, to) => ({ ...project, files: renamed(project.files, from, to) });
export const setPicture = (project, name, url) => ({ ...project, pictures: url == null ? without(project.pictures, name) : { ...project.pictures, [name]: url } });

/** Run fn(list of parts) on the one list that holds this part, wherever it is; fn gives the new list. */
function inList(project, name, fn) {
  const at = findPart(project, name);
  if (!at) return project;
  const go = (list, path) => (path.length ? list.map((p) => (p === path[0] ? { ...p, parts: go(p.parts, path.slice(1)) } : p)) : fn(list, at.index));
  return setScreen(project, at.screen, { parts: go(project.screens[at.screen].parts, at.path) });
}
/** Change some properties of a part. One that is set to undefined goes. */
export const setProps = (project, name, props) =>
  inList(project, name, (list) => list.map((p) => (p.name === name ? { ...p, props: Object.fromEntries(Object.entries({ ...p.props, ...props }).filter(([, v]) => v !== undefined)) } : p)));
const isLastOfThose = ({ path, list }) => list.length === 1 && !!kindOf(path.at(-1)?.type)?.only;
/** Whether a part can go: the last one in what only holds such (tabs without a tab) stays. */
export const canRemove = (project, name) => {
  const at = findPart(project, name);
  return !!at && !isLastOfThose(at);
};
export const removePart = (project, name) => (canRemove(project, name) ? inList(project, name, (list, index) => list.filter((_, i) => i !== index)) : project);

/**
 * Where a part of this kind comes to be when it is to go `to` a place as in putPart: there, or at the end of the one that shows where only such can be (of tabs the open one, or
 * else the first). Null where it can't be as what it is: a tab is only one in tabs. panes: { tabs: 'second' }, which one shows in the planner.
 */
export function fitPlace(project, to, type, panes = {}) {
  const outer = to.inside ? findPart(project, to.inside)?.part : null;
  if (canHold(outer?.type, type)) return to;
  const pane = kindOf(outer?.type)?.only && (outer.parts.find((p) => p.name === panes[outer.name]) || outer.parts[0]);
  return pane && canHold(pane.type, type) ? { screen: to.screen, inside: pane.name } : null;
}
/** Which one shows of those that show one at a time, { tabs: 'second' }. opened: the names of the tabs that were opened, the last one first; of the others the first shows. */
export const panesOf = (parts, opened) =>
  Object.fromEntries(allParts(parts).filter(({ type }) => kindOf(type)?.only).map(({ name, parts: own }) => [name, opened.find((one) => own.some((pane) => pane.name === one)) ?? own[0]?.name]));
/**
 * Where something is put: { screen, inside?: a part that holds others, at?: the place in it (the end without one) }. It goes where it can be (fitPlace), and what can't be there as
 * what it is becomes a column with the same parts.
 */
export function putPart(project, given, to) {
  const part = fitPlace(project, to, given.type) || !kindOf(given.type).inside ? given : asColumn(given);
  const { screen, inside, at } = fitPlace(project, to, part.type) || to;
  const put = (list) => {
    const out = [...list];
    out.splice(at ?? out.length, 0, part);
    return out;
  };
  const go = (list) => list.map((p) => (p.name === inside ? { ...p, parts: put(p.parts || []) } : p.parts ? { ...p, parts: go(p.parts) } : p));
  return setScreen(project, screen, { parts: inside ? go(project.screens[screen].parts) : put(project.screens[screen].parts) });
}
/** A new part of this kind with what it has in it at first, under free names. */
export function newPart(project, kind, given = {}) {
  const taken = partNames(project);
  const make = (type, props) => {
    const name = freeName(type, taken);
    taken.push(name);
    const { holds, starts = [] } = kindOf(type);
    return { type, name, props: { ...startProps(type), ...props }, ...(holds && { parts: starts.map((one) => make(one.type, one.props)) }) };
  };
  return make(kind, given);
}
/** A part moves: to a place as in putPart. Into itself it can't, and the last one in what only holds such stays. */
export function movePart(project, name, wanted) {
  const from = findPart(project, name);
  if (!from || isLastOfThose(from)) return project;
  const to = fitPlace(project, wanted, from.part.type) || wanted;
  if (name === to.inside || allParts(from.part.parts).some((p) => p.name === to.inside)) return project;
  // (Its own place counts while it is still there.)
  const same = (from.path.at(-1)?.name ?? null) === (to.inside ?? null) && from.screen === to.screen;
  const at = same && to.at != null && to.at > from.index ? to.at - 1 : to.at;
  return putPart(removePart(project, name), from.part, { ...to, at });
}
/** Out of what a part is in, right before (-1) or after (1) that: a place as in putPart. Further out where it can't be there, and null where it can't be anywhere. */
export function placeOut(project, name, way = 1) {
  const { screen, part, path } = findPart(project, name);
  const at = path.findLastIndex((_, i) => canHold(path[i - 1]?.type, part.type));
  if (at < 0) return null;
  const around = path[at - 1];
  return { screen, inside: around?.name, at: (around?.parts || project.screens[screen].parts).indexOf(path[at]) + (way > 0 ? 1 : 0) };
}
/** One place up (-1) or down (1) among the parts beside it, and out of what it is in at the end of that. */
export function stepPart(project, name, way) {
  const from = findPart(project, name);
  if (!from) return project;
  const to = from.index + way;
  if (to >= 0 && to < from.list.length) return inList(project, name, (list, index) => moved(list, index, to));
  const out = placeOut(project, name, way);
  return out ? movePart(project, name, out) : project;
}
const freshNames = (part, taken) => {
  const name = freeName(part.name, taken);
  taken.push(name);
  return { ...part, name, ...(part.parts && { parts: part.parts.map((p) => freshNames(p, taken)) }) };
};
/** A copy right after it: { project, name }. */
export function copyPart(project, name) {
  const from = findPart(project, name);
  const copy = freshNames(from.part, partNames(project));
  return { project: inList(project, name, (list, index) => list.toSpliced(index + 1, 0, copy)), name: copy.name };
}

export const setBar = (project, screen, bar) => setScreen(project, screen, { bar });

// (A screen is a file, too.)
const filesOf = (project) => Object.keys(project.files).map((file) => file.replace(/\.js$/, ''));

/** A new screen in a place: { project, name }. */
export function addScreen(project, place, title = '', screen = emptyScreen(title)) {
  const name = freeName(nameFrom(title, 'screen'), [...Object.keys(project.screens), ...filesOf(project), ...RESERVED]);
  return { project: setPlace({ ...project, screens: { ...project.screens, [name]: screen } }, place, { screens: [...project.places[place].screens, name] }), name };
}
/** A screen with its parts and what it does once more, under new names: { project, name }. */
export function copyScreen(project, from) {
  const taken = partNames(project);
  const names = new Map();
  const tabs = new Map();
  const again = (part) => {
    const name = freeName(part.name, taken);
    taken.push(name);
    names.set(part.name, name);
    if (part.type === 'tab') tabs.set(part.name, name);
    return { ...part, name, ...(part.parts && { parts: part.parts.map(again) }) };
  };
  const { parts, bar, ...rest } = project.screens[from];
  let it = { screens: { [from]: { ...rest, parts: parts.map(again), bar: bar.map(again) } }, logic: { ...(project.logic[from] && { [from]: project.logic[from] }) }, words: {} };
  // (What its tabs give are their names, and what is asked about that goes along.)
  if (tabs.size) it = withValues({ ...it, words: project.words, data: {}, files: {} }, (text) => tabs.get(text) ?? text);
  const made = addScreen({ ...project, words: each(project.words, (all, l) => (it.words[l] ? { ...all, ...it.words[l] } : all)) }, placeOfScreen(project, from), rest.title || from, it.screens[from]);
  const logic = it.logic[from] && [...names].reduce((l, [a, b]) => renameInLogic(l, 'PART', a, b), it.logic[from]);
  return { ...made, project: logic ? setLogic(made.project, made.name, logic) : made.project };
}
export function removeScreen(project, name) {
  const place = placeOfScreen(project, name);
  const screens = project.places[place].screens.filter((s) => s !== name);
  if (!screens.length) return project; // (a place has one at least)
  return setPlace({ ...project, screens: without(project.screens, name), logic: without(project.logic, name) }, place, { screens });
}
export const moveScreen = (project, name, to) => {
  const place = placeOfScreen(project, name);
  const { screens } = project.places[place];
  return setPlace(project, place, { screens: moved(screens, screens.indexOf(name), to) });
};
/** A new place with a screen of its own. */
export function addPlace(project, id, more = {}) {
  if (project.places[id]) return project;
  const name = freeName(`${id}Screen`, [...Object.keys(project.screens), ...filesOf(project), ...RESERVED]);
  // (A title has up to 40 letters, the name up to 60. Without one it is the name, cut short.)
  const places = { ...project.places, [id]: { ...([...project.name].length <= 40 && { title: project.name }), screens: [name], ...more } };
  return { ...project, screens: { ...project.screens, [name]: emptyScreen() }, places: Object.fromEntries(PLACES.filter((p) => places[p.id]).map((p) => [p.id, places[p.id]])) };
}
export function removePlace(project, id) {
  if (Object.keys(project.places).length < 2 || !project.places[id]) return project;
  const gone = project.places[id].screens;
  const keep = (object) => Object.fromEntries(Object.entries(object).filter(([name]) => !gone.includes(name)));
  return { ...project, places: without(project.places, id), screens: keep(project.screens), logic: keep(project.logic) };
}

/** A new piece of data: { project, name }. */
export function addData(project, wanted, field) {
  const name = freeName(isName(wanted) ? wanted : nameFrom(wanted, field.kind), Object.keys(project.data));
  return { project: { ...project, data: { ...project.data, [name]: { keep: 'person', start: KINDS.find((k) => k.kind === field.kind)?.start, ...field } } }, name };
}
export const setData = (project, name, field) => ({ ...project, data: { ...project.data, [name]: { ...project.data[name], ...field } } });
export const removeData = (project, name) => ({ ...project, data: without(project.data, name) });

// ---- Names, changed everywhere ----

const inAllLogic = (project, field, from, to, more) => ({
  ...project,
  logic: Object.fromEntries(Object.entries(project.logic).map(([name, l]) => [name, renameInLogic(l, field, from, to, more)])),
  files: Object.fromEntries(Object.entries(project.files).map(([name, body]) => [name, name.endsWith('.js') ? renameInCode(body, field, from, to, more) : body])),
});
/** Which list each part belongs to that is drawn for its things, or that draws them: part -> the name of the list. That is where a button's "item" comes from. */
export function listsOfParts(project) {
  const lists = new Map();
  const look = (parts, of) =>
    parts.forEach((part) => {
      const own = (kindOf(part.type).repeats && namesIn(part.props?.items).find((name) => Object.hasOwn(project.data, name))) || of;
      if (own) lists.set(part.name, own);
      if (part.parts) look(part.parts, own);
    });
  for (const { parts } of Object.values(project.screens)) look(parts);
  return lists;
}
const mapParts = (project, fn) => {
  const go = (part) => {
    const now = fn(part);
    return now.parts ? { ...now, parts: now.parts.map(go) } : now;
  };
  return { ...project, screens: Object.fromEntries(Object.entries(project.screens).map(([name, s]) => [name, { ...s, parts: s.parts.map(go), bar: s.bar.map(go) }])) };
};

/** The properties of a part with what stands in their sums changed: inWords(text) for texts with {…} in them, inSum(sum). */
const inProps = (props, type, inWords, inSum) =>
  Object.fromEntries(
    Object.entries(props || {}).map(([key, value]) => {
      const { kind } = propsOf(type).find((p) => p.key === key) || {};
      if (typeof value !== 'string') return [key, kind === 'options' ? value.map(inWords) : value];
      if (kind === 'text' || kind === 'picture' || kind === 'label') return [key, inWords(value)];
      return [key, ['sum', 'yesSum', 'list', 'data'].includes(kind) ? inSum(value) : value];
    }),
  );

export function renamePart(project, from, to) {
  if (from === to || !isName(to) || partNames(project).includes(to)) return project;
  const now = inAllLogic(mapParts(project, (part) => (part.name === from ? { ...part, name: to } : part)), 'PART', from, to);
  return findPart(project, from)?.part.type === 'tab' ? renameValue(now, from, to) : now; // (tabs give the name of the one that is open)
}
export function renameScreen(project, from, to) {
  if (from === to || !isName(to) || RESERVED.includes(to) || project.screens[to] || filesOf(project).includes(to)) return project;
  const opens = mapParts(project, (part) => (part.props?.opens === from ? { ...part, props: { ...part.props, opens: to } } : part.opens === from ? { ...part, opens: to } : part));
  const places = Object.fromEntries(Object.entries(project.places).map(([id, p]) => [id, { ...p, screens: p.screens.map((s) => (s === from ? to : s)) }]));
  return inAllLogic({ ...opens, screens: renamed(opens.screens, from, to), logic: renamed(project.logic, from, to), places }, 'SCREEN', from, to);
}
/** Data gets another name: in sums, in words and their translations, in blocks and in code. */
export function renameData(project, from, to) {
  if (from === to || !isName(to) || project.data[to]) return project;
  const inWords = (text) => renameInText(text, from, to);
  const change = (props, type) => inProps(props, type, inWords, (sum) => renameIn(sum, from, to));
  const kept = new Set(); // texts in which the name is that of a field, so they stay
  const keep = (props) => Object.values(props || {}).flat().forEach((text) => kept.add(text));
  // In a list whose things have a field of the same name it is that one: {title} is the book's.
  const go = (part, inside) => {
    if (!part.type) return { ...part, label: inWords(part.label) };
    let { props } = part;
    const own = !inside && !!kindOf(part.type).repeats && !!fieldsOf(project, props?.items)?.[from];
    if (inside) keep(props);
    else props = { ...change(props, part.type), ...(own && props.only && { only: props.only }) }; // (only is about its things)
    return { ...part, props, ...(part.parts && { parts: part.parts.map((p) => go(p, inside || own)) }) };
  };
  const screens = Object.fromEntries(
    Object.entries(project.screens).map(([name, s]) => [name, { ...s, title: inWords(s.title), ...(s.search === from && { search: to }), ...(s.searchHint && { searchHint: inWords(s.searchHint) }), parts: s.parts.map((p) => go(p, false)), bar: s.bar.map((b) => go(b, false)) }]),
  );
  const hasField = (list) => Object.hasOwn(project.data[list]?.fields || {}, from);
  const now = inAllLogic({ ...project, screens, data: renamed(project.data, from, to) }, 'DATA', from, to, { lists: listsOfParts(project), isField: (list) => (list === undefined ? Object.keys(project.data).some(hasField) : hasField(list)), kept });
  const words = Object.fromEntries(
    Object.entries(project.words).map(([l, all]) => [l, Object.fromEntries(Object.entries(all).flatMap(([a, b]) => (inWords(a) === a ? [[a, b]] : [[inWords(a), inWords(b)], ...(kept.has(a) ? [[a, b]] : [])])))]),
  );
  return { ...now, words };
}
/** All that can be picked in a part: the options of a choice, the columns of a board. */
export const picksOf = ({ type, props }) => propsOf(type).filter(({ kind, key }) => kind === 'options' && Array.isArray(props[key])).flatMap(({ key }) => props[key]);
/**
 * What is picked is kept in the data as it is written. When it is written in another way, what begins with it and what is compared with it goes along: in the data, in sums, in blocks and
 * in code. change(text) gives what it becomes, or the same. (The parts that it is picked in stay as they are.)
 */
export function withValues(project, change) {
  const inSum = (sum) => valuesInCode(sum, change);
  const inWords = (text) => inHoles(text, inSum);
  const inStart = (value) => (typeof value === 'string' ? change(value) : Array.isArray(value) ? value.map(inStart) : value && typeof value === 'object' ? each(value, inStart) : value);
  const now = mapParts(project, (part) => (part.type ? { ...part, props: inProps(part.props, part.type, inWords, inSum) } : { ...part, label: inWords(part.label) }));
  return {
    ...now,
    data: each(project.data, (field) => (field.start == null ? field : { ...field, start: inStart(field.start) })),
    logic: each(project.logic, (logic) => valuesInLogic(logic, change)),
    files: each(project.files, (body, name) => (name.endsWith('.js') ? inSum(body) : body)),
    words: each(project.words, (all) => Object.fromEntries(Object.entries(all).map(([a, b]) => [inWords(a), inWords(b)]))),
  };
}
/** The same project where nothing of it had that value, or where there is another part that still gives it. */
function renameValue(project, from, to) {
  if (partsOf(project).some((part) => picksOf(part).includes(from))) return project;
  let isUsed = false;
  const now = withValues(project, (text) => (text === from ? ((isUsed = true), to) : text));
  return isUsed ? now : project;
}
/** In this part something that can be picked is called `to` now. Parts that keep the same field in the data have it to pick from, too. Gives the same project where there is nothing else to change. */
export function renamePick(project, name, from, to) {
  const keptIn = ({ props }) => props.field || props.data?.split('.').at(-1);
  const at = findPart(project, name);
  const field = at && keptIn(at.part);
  const others = partsOf(project).filter((part) => field && part.name !== name && keptIn(part) === field && picksOf(part).includes(from) && !picksOf(part).includes(to)).map((part) => part.name);
  const now = others.reduce((p, other) => setProps(p, other, each(findPart(p, other).part.props, (value) => (Array.isArray(value) ? value.map((one) => (one === from ? to : one)) : value))), project);
  return renameValue(now, from, to);
}
/** Whether what somebody wrote as code still has the old one: not all that it may be there for can be told. */
export const isLeft = ({ logic, files }, text) =>
  [...Object.values(logic).map((one) => (one.use === 'code' ? one.text : '')), ...Object.keys(files).map((name) => (name.endsWith('.js') ? files[name] : ''))].some((code) => isInCode(code, text));
/** The words of a text change: its translations stay with it, unless the old one is still used somewhere (used: all texts of the project after the change). */
export function keepWords(project, from, to, used) {
  if (!from || from === to || !to) return project;
  const words = Object.fromEntries(
    Object.entries(project.words).map(([l, all]) => {
      if (!(from in all) || to in all) return [l, all];
      return [l, used.has(from) ? all : renamed(all, from, to)];
    }),
  );
  return { ...project, words };
}
