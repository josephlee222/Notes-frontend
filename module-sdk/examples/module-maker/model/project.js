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
import { kindOf, KINDS, PLACES, propsOf, startProps } from './catalogue.js';
import { renameIn, renameInText } from '../made/expr.js';

export const FORMAT = 1;
export const LANGUAGES = ['en', 'ja', 'zh-Hans', 'zh-Hant'];
export const COLORS = ['#1a73e8', '#1b7f4b', '#c2571a', '#7b4fc9', '#b3386b', '#00838f', '#5f6368', '#9a5b00'];
/** What can't be the name of a screen: these are files of every package, or words of the language. */
export const RESERVED = ['page', 'panel', 'block', 'action', 'project', 'words', 'kit', 'shared', 'module', 'maker', 'index'];
const WORDS = new Set('break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await async of and or not contains nothing item index given note screen data when part go back t tn arguments eval undefined NaN Infinity'.split(' '));
export const NAME = /^[\p{L}_$][\p{L}\p{N}_$]{0,39}$/u;
/** Whether a name can be used in code and sums. */
export const isName = (name) => NAME.test(name) && !WORDS.has(name);

/** A name from words: 'Add a glass' -> 'addAGlass'. What is left of a text that has no letters for it is `otherwise`. */
export function nameFrom(words, otherwise = 'thing') {
  const parts = String(words || '').normalize('NFC').replace(/\{[^}]*\}/g, ' ').match(/[\p{L}\p{N}]+/gu) || [];
  const name = parts.slice(0, 4).map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p[0].toLowerCase() + p.slice(1))).join('').replace(/^\p{N}+/u, '').slice(0, 30);
  return isName(name) ? name : otherwise;
}
/** The same name, or with the first number behind it that is free. */
export function freeName(name, taken) {
  const has = new Set(taken);
  if (!has.has(name) && isName(name)) return name;
  const base = name.replace(/\d+$/, '') || name;
  for (let n = 2; ; n++) if (!has.has(`${base}${n}`) && isName(`${base}${n}`)) return `${base}${n}`;
}
/** An id for module.json: 'Water tracker' -> 'water-tracker'. */
export function idFrom(name) {
  const id = String(name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 32).replace(/-+$/, '');
  return id.length > 2 ? id : `my-module${id ? `-${id}` : ''}`.slice(0, 32);
}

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

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v) => (typeof v === 'string' ? v : '');
/** Put a project right that comes from a file or from an older version: what isn't understood goes, and what has to be there is. */
export function tidy(raw) {
  if (!isObject(raw)) throw new Error('This is not a module that was made here');
  if (raw.format > FORMAT) throw new Error('This module was made with a newer version of the maker');
  const kinds = new Set(KINDS.map((k) => k.kind));
  const names = new Set();
  const part = (p) => {
    if (!isObject(p) || !kindOf(p.type)) return [];
    const name = freeName(isName(text(p.name)) ? p.name : p.type, names);
    names.add(name);
    return [{ type: p.type, name, props: isObject(p.props) ? p.props : {}, ...(kindOf(p.type).holds && { parts: (Array.isArray(p.parts) ? p.parts : []).flatMap(part) }) }];
  };
  const screens = Object.fromEntries(
    Object.entries(isObject(raw.screens) ? raw.screens : {}).filter(([name, s]) => isName(name) && !RESERVED.includes(name) && isObject(s)).map(([name, s]) => [
      name,
      {
        ...s,
        title: text(s.title),
        parts: (Array.isArray(s.parts) ? s.parts : []).flatMap(part),
        bar: (Array.isArray(s.bar) ? s.bar : []).filter(isObject).map((b) => {
          const own = freeName(isName(text(b.name)) ? b.name : 'barButton', names);
          names.add(own);
          return { ...b, name: own, label: text(b.label) };
        }),
      },
    ]),
  );
  const placed = new Set();
  const places = {};
  for (const { id } of PLACES) {
    const place = raw.places?.[id];
    if (!isObject(place)) continue;
    const own = (Array.isArray(place.screens) ? place.screens : []).filter((name) => screens[name] && !placed.has(name));
    own.forEach((name) => placed.add(name));
    if (!own.length) {
      const name = freeName(id === 'page' ? 'main' : `${id}Screen`, Object.keys(screens));
      screens[name] = emptyScreen();
      placed.add(name);
      own.push(name);
    }
    places[id] = { ...place, screens: own };
  }
  if (!Object.keys(places).length) {
    const name = freeName('main', Object.keys(screens).filter((n) => placed.has(n)));
    screens[name] ||= emptyScreen();
    places.page = { screens: [name] };
    placed.add(name);
  }
  const data = Object.fromEntries(Object.entries(isObject(raw.data) ? raw.data : {}).filter(([name, f]) => isName(name) && kinds.has(f?.kind)).map(([name, f]) => [name, { keep: 'person', ...f }]));
  return {
    format: FORMAT,
    id: text(raw.id) || 'my-module',
    name: text(raw.name) || 'My module',
    version: text(raw.version) || '1.0.0',
    summary: text(raw.summary),
    author: text(raw.author),
    color: COLORS.includes(raw.color) || /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : COLORS[0],
    icon: isObject(raw.icon) && raw.icon.d ? { name: text(raw.icon.name), d: text(raw.icon.d) } : null,
    language: LANGUAGES.includes(raw.language) ? raw.language : 'en',
    languages: [...new Set(Array.isArray(raw.languages) ? raw.languages : [])].filter((l) => LANGUAGES.includes(l) && l !== (raw.language || 'en')),
    words: isObject(raw.words) ? raw.words : {},
    data,
    places,
    screens: Object.fromEntries(Object.entries(screens).filter(([name]) => placed.has(name))),
    logic: Object.fromEntries(Object.entries(isObject(raw.logic) ? raw.logic : {}).filter(([name, l]) => (name === 'shared' || placed.has(name)) && isObject(l)).map(([name, l]) => [name, { use: l.use === 'code' ? 'code' : 'blocks', blocks: isObject(l.blocks) ? l.blocks : null, text: text(l.text) }])),
    files: Object.fromEntries(Object.entries(isObject(raw.files) ? raw.files : {}).filter(([, body]) => typeof body === 'string')),
    pictures: Object.fromEntries(Object.entries(isObject(raw.pictures) ? raw.pictures : {}).filter(([, url]) => /^data:image\//.test(url))),
    network: (Array.isArray(raw.network) ? raw.network : []).filter((n) => typeof n === 'string'),
    asks: (Array.isArray(raw.asks) ? raw.asks : []).filter((n) => typeof n === 'string'),
  };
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
  const name = /[\p{L}_$][\p{L}\p{N}_$]*(?!\s*\()/u.exec(String(items || '').replace(/[\p{L}_$][\p{L}\p{N}_$]*\s*\(/gu, ''))?.[0];
  return project.data[name]?.kind === 'records' ? project.data[name].fields || {} : null;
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
export const removePart = (project, name) => inList(project, name, (list, index) => list.filter((_, i) => i !== index));

/** Where something is put: { screen, inside?: a part that holds others, at?: the place in it (the end without one) }. */
export function putPart(project, part, { screen, inside, at }) {
  const put = (list) => {
    const out = [...list];
    out.splice(at ?? out.length, 0, part);
    return out;
  };
  const go = (list) => list.map((p) => (p.name === inside ? { ...p, parts: put(p.parts || []) } : p.parts ? { ...p, parts: go(p.parts) } : p));
  return setScreen(project, screen, { parts: inside ? go(project.screens[screen].parts) : put(project.screens[screen].parts) });
}
/** A new part of this kind, with a free name. */
export const newPart = (project, type, props = {}) => ({ type, name: freeName(type, partNames(project)), props: { ...startProps(type), ...props }, ...(kindOf(type).holds && { parts: [] }) });
/** A part moves: to a place as in putPart. Into itself it can't. */
export function movePart(project, name, to) {
  const from = findPart(project, name);
  if (!from || name === to.inside || allParts(from.part.parts).some((p) => p.name === to.inside)) return project;
  // (Its own place counts while it is still there.)
  const same = (from.path.at(-1)?.name ?? null) === (to.inside ?? null) && from.screen === to.screen;
  const at = same && to.at != null && to.at > from.index ? to.at - 1 : to.at;
  return putPart(removePart(project, name), from.part, { ...to, at });
}
/** One place up (-1) or down (1) among the parts beside it, and out of what it is in at the end of that. */
export function stepPart(project, name, way) {
  const from = findPart(project, name);
  if (!from) return project;
  const to = from.index + way;
  if (to >= 0 && to < from.list.length) return inList(project, name, (list, index) => moved(list, index, to));
  const around = from.path.at(-1);
  if (!around) return project;
  const outer = findPart(project, around.name);
  return movePart(project, name, { screen: from.screen, inside: outer.path.at(-1)?.name, at: outer.index + (way > 0 ? 1 : 0) });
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
  const again = (part) => {
    const name = freeName(part.name, taken);
    taken.push(name);
    names.set(part.name, name);
    return { ...part, name, ...(part.parts && { parts: part.parts.map(again) }) };
  };
  const { parts, bar, ...rest } = project.screens[from];
  const made = addScreen(project, placeOfScreen(project, from), rest.title || from, { ...rest, parts: parts.map(again), bar: bar.map(again) });
  const logic = project.logic[from] && [...names].reduce((l, [a, b]) => renameInLogic(l, 'PART', a, b), project.logic[from]);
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
  const places = { ...project.places, [id]: { title: project.name, screens: [name], ...more } };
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

// What in blocks holds a name: the fields of this name, in every block (blocks/index.js keeps to it).
export const NAME_FIELDS = ['PART', 'SCREEN', 'DATA'];
/** Go through all blocks of a workspace as Blockly saves it: fn(block) gives the same one or a changed one. */
export function mapBlocks(saved, fn) {
  const go = (block) => {
    const now = fn(block);
    const inputs = now.inputs && Object.fromEntries(Object.entries(now.inputs).map(([key, { block: inner, shadow }]) => [key, { ...(shadow && { shadow: go(shadow) }), ...(inner && { block: go(inner) }) }]));
    return { ...now, ...(inputs && { inputs }), ...(now.next && { next: { ...now.next, block: go(now.next.block) } }) };
  };
  return saved?.blocks?.blocks ? { ...saved, blocks: { ...saved.blocks, blocks: saved.blocks.blocks.map(go) } } : saved;
}
const escape = (name) => name.replace(/[$]/g, '\\$&');
/** In what a screen does, a name becomes another: field 'PART', 'SCREEN' or 'DATA'. */
function renameInLogic(logic, field, from, to) {
  const blocks = mapBlocks(logic.blocks, (block) => {
    const fields = Object.entries(block.fields || {}).map(([key, value]) => {
      if (key === field && value === from) return [key, to];
      // (Words with sums in them, and sums.)
      if (field === 'DATA' && (key === 'TEXT' || key === 'ONE')) return [key, renameInText(value, from, to)];
      return field === 'DATA' && key === 'SUM' ? [key, renameIn(value, from, to)] : [key, value];
    });
    return block.fields ? { ...block, fields: Object.fromEntries(fields) } : block;
  });
  return { ...logic, blocks, text: renameInCode(logic.text, field, from, to) };
}
function renameInCode(code, field, from, to) {
  const name = escape(from);
  const quoted = (before) => new RegExp(`(${before}\\s*\\(\\s*)(['"])${name}\\2`, 'gu');
  if (field === 'PART') return code.replace(quoted('\\b(?:part|when\\.(?:pressed|edited))'), `$1$2${to}$2`);
  if (field === 'SCREEN') return code.replace(quoted('\\b(?:go|when\\.opens)'), `$1$2${to}$2`);
  return code.replace(new RegExp(`(\\bdata\\s*\\.\\s*)${name}(?![\\p{L}\\p{N}_$])`, 'gu'), `$1${to}`).replace(quoted('\\b(?:reset|when\\.changes)'), `$1$2${to}$2`);
}
const inAllLogic = (project, field, from, to) => ({
  ...project,
  logic: Object.fromEntries(Object.entries(project.logic).map(([name, l]) => [name, renameInLogic(l, field, from, to)])),
  files: Object.fromEntries(Object.entries(project.files).map(([name, body]) => [name, name.endsWith('.js') ? renameInCode(body, field, from, to) : body])),
});
const mapParts = (project, fn) => {
  const go = (part) => {
    const now = fn(part);
    return now.parts ? { ...now, parts: now.parts.map(go) } : now;
  };
  return { ...project, screens: Object.fromEntries(Object.entries(project.screens).map(([name, s]) => [name, { ...s, parts: s.parts.map(go), bar: s.bar.map(go) }])) };
};

export function renamePart(project, from, to) {
  if (from === to || !isName(to) || partNames(project).includes(to)) return project;
  return inAllLogic(mapParts(project, (part) => (part.name === from ? { ...part, name: to } : part)), 'PART', from, to);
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
  const kept = new Set(); // texts in which the name is that of a field, so they stay
  const keep = (props) => Object.values(props || {}).flat().forEach((text) => kept.add(text));
  const change = (props, type) =>
    Object.fromEntries(
      Object.entries(props || {}).map(([key, value]) => {
        const { kind } = propsOf(type).find((p) => p.key === key) || {};
        if (typeof value !== 'string') return [key, kind === 'options' ? value.map(inWords) : value];
        if (kind === 'text' || kind === 'picture' || kind === 'label') return [key, inWords(value)];
        return [key, ['sum', 'yesSum', 'list', 'data'].includes(kind) ? renameIn(value, from, to) : value];
      }),
    );
  // In a list whose things have a field of the same name it is that one: {title} is the book's.
  const go = (part, inside) => {
    if (!part.type) return { ...part, label: inWords(part.label) };
    let { props } = part;
    const own = !inside && !!kindOf(part.type).repeats && !!fieldsOf(project, props?.items)?.[from];
    if (inside) keep(props);
    else props = own ? { ...props, ...change({ items: props.items, empty: props.empty ?? '' }, part.type) } : change(props, part.type);
    return { ...part, props, ...(part.parts && { parts: part.parts.map((p) => go(p, inside || own)) }) };
  };
  const screens = Object.fromEntries(
    Object.entries(project.screens).map(([name, s]) => [name, { ...s, title: inWords(s.title), ...(s.search === from && { search: to }), ...(s.searchHint && { searchHint: inWords(s.searchHint) }), parts: s.parts.map((p) => go(p, false)), bar: s.bar.map((b) => go(b, false)) }]),
  );
  const words = Object.fromEntries(
    Object.entries(project.words).map(([l, all]) => [l, Object.fromEntries(Object.entries(all).flatMap(([a, b]) => (inWords(a) === a ? [[a, b]] : [[inWords(a), inWords(b)], ...(kept.has(a) ? [[a, b]] : [])])))]),
  );
  return inAllLogic({ ...project, screens, words, data: renamed(project.data, from, to) }, 'DATA', from, to);
}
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
