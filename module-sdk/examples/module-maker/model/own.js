// A part of the person's own: taken out of a project with all that it needs, and put into another one. It is kept as a small project: one page with the screen "main", on which there
// is this part and nothing else, and beside it only the data, screens, pictures, files and words that it uses, and what it does. So all that works on a project works on it.
// To take is to copy the project and to cut it down; to put in is to rename in the small one until no name meets another, and to lay the two together then.
//
// Where a side has code (and not blocks), ownCode.js is needed: takesCode() and needsCode() say when, and it is handed over as `code`. blocks: what makes blocks of code.
import { allBlocks, topBlocks } from '../blocks/edit.js';
import { doesImport, importsOf } from '../code/imports.js';
import { linesWith, sumsIn, usesOf, withoutComments } from '../data/uses.js';
import { picturesIn, renameCode } from '../details/files.js';
import { namesIn } from '../made/expr.js';
import { factsOf } from '../problems/codeFacts.js';
import { EVENTS, KINDS, kindOf, propsOf } from './catalogue.js';
import { hasOwnCode } from './from.js';
import { codeOf, does, functionsIn, isCode } from './logic.js';
import { blockPieces } from './pieces.js';
import { allParts, emptyScreen, fieldsOf, findPart, freeName, partNames, renameScreen, tidy } from './project.js';
import { textsOf } from './words.js';

export { clashOf, inBlocks, needsCode, putOwn, turnsToCode, unknownIn } from './putOwn.js';

const SHARED = 'shared';
const only = (object, fits) => Object.fromEntries(Object.entries(object).filter(([key, value]) => fits(key, value)));
const NONE = blockPieces(null);

/** Whether ownCode.js has to be there to take a part out of this project. */
export const takesCode = (project) => Object.values(project.logic).some(isCode);

const HAPPENS = Object.keys(EVENTS).join('|');
const QUOTED = `(['"\`])(.*?)\\1`;
const PARTS = new RegExp(`\\b(?:part|when\\s*\\.\\s*(?:${HAPPENS}))\\s*\\(\\s*${QUOTED}`, 'gu');
const GOES = new RegExp(`\\bgo\\s*\\(\\s*${QUOTED}`, 'gu');
const named = (code, pattern) => [...withoutComments(code).matchAll(pattern)].map((m) => m[2]);
/** The screens that it goes to. */
const goesTo = (logic) => (logic.use === 'code' ? named(logic.text, GOES) : topBlocks(logic.blocks).flatMap(allBlocks).flatMap(({ fields = {} }) => [fields.SCREEN, ...named(fields.CODE, GOES)]).filter(Boolean));
/** What is given to the function for what happens to a part: when.edited('name', (value, item) => …) gives ['value', 'item']. */
function givenTo(code, name) {
  const found = new RegExp(`\\bwhen\\s*\\.\\s*(${HAPPENS})\\s*\\(\\s*(['"\`])${name}\\2\\s*,\\s*(?:async\\s*)?(?:function\\s*\\w*\\s*)?(?:\\(([^)]*)\\)|([\\p{L}_$][\\p{L}\\p{N}_$]*))`, 'gu');
  return [...code.matchAll(found)].map(([, event, , all, one]) => ({ event, given: (all ?? one).split(',').filter((text) => text.trim()).length }));
}
const ITEM_AT = { edited: 2 }; // (the value comes first there)

/** The list around a part without which it says nothing: it shows a field of its things, or does something with one. The outermost such list, or null. */
function listNeeded(project, at, code) {
  const around = at.path.filter((part) => kindOf(part.type).repeats);
  const gives = (part) => (kindOf(part.type).repeats ? ['item', 'index', ...Object.keys(fieldsOf(project, part.props.items) || {})] : part.type === 'notes' ? ['item', 'index'] : []);
  const asks = (root) => {
    const names = new Set();
    (function look(part, here) {
      const inner = new Set([...here, ...gives(part)]);
      for (const { key, kind } of propsOf(part.type)) for (const name of sumsIn(part.props[key], kind).flatMap(namesIn)) if (!(key === 'only' ? inner : here).has(name)) names.add(name);
      if (!inner.has('item') && givenTo(code, part.name).some(({ event, given }) => given >= (ITEM_AT[event] || 1))) names.add('item');
      part.parts?.forEach((one) => look(one, inner));
    })(root, new Set());
    return names;
  };
  let needed = null;
  for (let left = around; left.length; ) {
    const names = asks(needed || at.part);
    const first = left.findIndex((list, i) => gives(list).some((name) => names.has(name) && !left.slice(i + 1).some((nearer) => gives(nearer).includes(name))));
    if (first < 0) break;
    needed = left[first];
    left = left.slice(0, first);
  }
  return needed;
}

/** Everything in it that is a text. */
export const textsIn = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textsIn) : []);
/** What only leads to what isn't here is left out. */
const withoutWays = (screens) => {
  const isHere = (to) => Object.hasOwn(screens, to);
  const go = (part) => ({ ...part, props: only(part.props, (key, value) => key !== 'opens' || isHere(value)), ...(part.parts && { parts: part.parts.map(go) }) });
  return Object.fromEntries(Object.entries(screens).map(([name, s]) => [name, { ...s, parts: s.parts.map(go), bar: s.bar.map((b) => only(b, (key, value) => key !== 'opens' || isHere(value))) }]));
};

/** The project with only this part, and what it needs. ids: the pieces of its screen that say what it does; read(file): its pieces; isAll(code): whether that needs all data there is. */
function cutOut(project, { part, screen }, ids, { screens: takeScreens, start, read, isAll }) {
  const own = read(screen);
  const shared = read(SHARED);
  const logic = { [screen]: own.cut(own.used(ids)) };
  const screens = { [screen]: { ...emptyScreen(), parts: [part] } };
  const files = new Set();
  const calls = new Set(); // names of shared functions
  const ways = allParts([part]).map((one) => one.props.opens);
  /** What something that goes along needs: the screens it goes to, the shared functions it calls, and the files it uses with what those need. */
  const look = (one, called = []) => {
    ways.push(...goesTo(one));
    called.forEach((name) => calls.add(name));
    if (one.use !== 'code') return;
    importsOf(one.text).filter(({ source }) => source === `./${SHARED}.js`).forEach(({ names }) => names.forEach(({ name }) => calls.add(name)));
    for (const file of Object.keys(project.files)) {
      if (!file.endsWith('.js') || files.has(file) || !doesImport(one.text, file)) continue;
      files.add(file);
      look({ use: 'code', text: project.files[file] });
    }
  };
  const callsOf = (name, all) => (logic[name].use === 'blocks' ? read(name).calls(all) : []);
  look(logic[screen], callsOf(screen, own.used(ids)));
  const called = () => shared.used(shared.tops.filter(({ makes }) => makes.some((name) => calls.has(name) || calls.has('*'))).map(({ id }) => id));
  // (And on from there: a screen may call a shared function, and that may go to one more screen.)
  const found = () => calls.size + files.size + Object.keys(screens).length;
  for (let before = 0; before !== found(); ) {
    before = found();
    look(shared.cut(called()));
    for (const to of ways.splice(0)) {
      if (!takeScreens || !to || screens[to] || !Object.hasOwn(project.screens, to)) continue;
      screens[to] = project.screens[to];
      ways.push(...allParts(screens[to].parts).map((one) => one.props.opens), ...screens[to].bar.map((b) => b.opens));
      if (read(to) === NONE) continue;
      logic[to] = { ...project.logic[to], ...(isCode(project.logic[to]) ? { blocks: null } : { text: '' }) };
      look(logic[to], callsOf(to, read(to).tops.map(({ id }) => id)));
    }
  }
  if (called().size) logic[SHARED] = shared.cut(called());

  let small = { ...project, places: { page: { screens: Object.keys(screens) } }, screens: withoutWays(screens), logic: only(logic, (_, l) => does(l)), files: only(project.files, (name) => files.has(name)), summary: '', author: '', icon: null, asks: [] };
  const takesAll = [...Object.values(small.logic).filter(isCode).map(({ text }) => text), ...Object.keys(small.files).filter((name) => name.endsWith('.js')).map((name) => small.files[name])].some(isAll);
  small.data = takesAll ? project.data : only(project.data, (name) => usesOf(small, name).length);
  if (!start) small.data = withoutStarts(small.data);
  const pictures = picturesIn(small);
  small.pictures = only(project.pictures, (name) => pictures.some(({ fits }) => fits(name)));
  const sites = new Set([...factsOf(small).hosts, ...[small.screens, small.data].flatMap(textsIn).flatMap((text) => text.toLowerCase().match(/https:\/\/[^/{}?#\s'"]+/g) || [])]);
  small.network = project.network.filter((site) => sites.has(site.toLowerCase()));
  // The screen it stands on is "main" here: whatever leads back to that will lead to the one that it is put on.
  if (screen !== 'main') {
    const names = [...Object.keys(small.screens), ...Object.keys(small.files).map((file) => file.replace(/\.js$/, ''))];
    if (small.screens.main) small = renameScreen(small, 'main', freeName('main', names));
    if (small.files['main.js']) small = renameCode(small, 'main.js', `${freeName('main', names)}.js`);
    small = renameScreen(small, screen, 'main');
  }
  return small;
}

/** The first text in a thing of a list, or the first number. */
const firstIn = (one) => [(value) => typeof value === 'string' && value.trim(), (value) => typeof value === 'number'].map((fits) => Object.entries(one).find(([key, value]) => key !== 'id' && fits(value))?.[1]).find((value) => value !== undefined);
/** What data starts with that somebody wrote: { words: the first three, more: how many there are besides }. Nothing for a number or a switch. */
export function startOf({ kind, start }) {
  const all = kind === 'text' ? [start] : kind === 'list' ? start : kind === 'records' ? start.map((one) => firstIn(one) ?? '…') : [];
  const words = all.map((one) => String(one).replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { words: words.slice(0, 3), more: Math.max(words.length - 3, 0) };
}
/** Data that starts with nothing where somebody wrote something. says(name, field): whether it does. */
export const withoutStarts = (data, says = (_, field) => startOf(field).words.length) =>
  Object.fromEntries(Object.entries(data).map(([name, field]) => [name, says(name, field) ? { ...field, start: structuredClone(KINDS.find((k) => k.kind === field.kind).start) } : field]));

/**
 * A part as one of the person's own. screens: also the screens that it opens; start: also what the data starts with; also: the ids of other things that its screen does and that go along
 * (without it, those that are about nothing else). Gives
 *   own, name      the small project, and the name of the part that was taken: the list around it, where it says nothing without that
 *   brings         { parts, blocks, lines, data, functions, screens, pictures: [{ name, size }], files, languages, starts: [{ name, words, more }], styles }: what goes along
 *   also           [{ id, block, on }]: what the screen does besides and that has to do with it. block: for describe()
 *   stays, around  names of parts that what it does needs and that stay here, and the part that has all of them in it, if there is one
 *   wider          the sum of the list that was taken instead, or null      needs: 'given' or 'note' when it says nothing on a screen without that, else ''
 *   unread         names of files ('shared') whose code has a mistake, so that nothing of what they do is there
 */
export function takePart(project, name, { screens = true, start = true, also, code } = {}) {
  const at = findPart(project, name);
  const list = listNeeded(project, at, codeOf(project, at.screen).code);
  const part = list || at.part;
  const found = new Map();
  const unread = [];
  const read = (file) => {
    if (!found.has(file)) {
      const logic = project.logic[file];
      const all = !does(logic) ? NONE : isCode(logic) ? code.codePieces(logic.text) : blockPieces(logic.blocks);
      if (!all) unread.push(file);
      found.set(file, all || NONE);
    }
    return found.get(file);
  };
  const names = new Set(allParts([part]).map((one) => one.name));
  const isAll = (text) => !!code?.takesAllData(text);
  const all = { screens, start, read, isAll };
  const from = { part, screen: at.screen };
  const own = read(at.screen);
  const mine = own.tops.filter((top) => names.has(top.part)).map(({ id }) => id);
  let small = cutOut(project, from, mine, all);

  // What else the screen does that is about one of these parts or this data.
  const there = new Set(partNames(small));
  const about = own.tops.filter((top) => top.block && !top.part && !top.makes.length).flatMap(({ id, block }) => {
    const text = codeOf({ ...project, logic: { ...project.logic, [at.screen]: own.cut(own.used([id])) } }, at.screen).code;
    const parts = named(text, PARTS);
    const data = Object.keys(project.data).filter((one) => isAll(text) || linesWith(text, one).length);
    if (!parts.some((one) => names.has(one)) && !data.some((one) => small.data[one])) return [];
    return [{ id, block, on: parts.every((one) => there.has(one)) && data.every((one) => small.data[one]) }];
  });
  const taken = about.filter(({ id, on }) => (also ? also.includes(id) : on)).map(({ id }) => id);
  if (taken.length) small = cutOut(project, from, [...mine, ...taken], all);

  const isKnown = new Set(partNames(project));
  const has = new Set(partNames(small));
  const codes = Object.keys(small.logic).map((file) => codeOf(small, file).code);
  const stays = [...new Set(codes.flatMap((text) => named(text, PARTS)))].filter((one) => isKnown.has(one) && !has.has(one));
  const sums = allParts([part]).flatMap((one) => propsOf(one.type).flatMap(({ key, kind }) => sumsIn(one.props[key], kind))).flatMap(namesIn);
  const says = withoutComments(codeOf(small, 'main').code);
  const needs = sums.includes('given') || /\bgiven\s*\(/.test(says) ? 'given' : (sums.includes('note') && !project.data.note) || /\bnote\s*\(|\bwhen\s*\.\s*noteChange\b/.test(says) ? 'note' : '';

  const texts = new Set(textsOf({ ...small, name: '-' }).map(({ text }) => text)); // (its name is no text in it)
  small.words = Object.fromEntries(Object.entries(project.words).map(([l, words]) => [l, only(words, (text) => texts.has(text))]));
  // (Where its code came from goes along with that, see from.js, and nothing else of where the project did.)
  small = tidy({ ...small, name: part.name, from: hasOwnCode(small) ? project.from?.filter((one) => one.code) : null });
  const { main } = small.logic;
  return {
    own: small,
    name: part.name,
    brings: {
      parts: names.size - 1,
      blocks: main?.use === 'blocks' ? topBlocks(main.blocks).length : 0,
      lines: main?.use === 'code' ? main.text.split('\n').filter((line) => line.trim() && !/^import\b/.test(line)).length : 0,
      data: Object.keys(small.data),
      functions: !small.logic.shared ? [] : isCode(small.logic.shared) ? functionsIn(small.logic.shared.text) : [...blockPieces(small.logic.shared.blocks).makers.keys()],
      screens: Object.keys(small.screens).filter((screen) => screen !== 'main'),
      pictures: Object.entries(small.pictures).map(([one, url]) => ({ name: one, size: url.length })),
      files: Object.keys(small.files),
      languages: small.languages.filter((l) => Object.keys(small.words[l] || {}).length),
      starts: Object.entries(project.data).filter(([one]) => small.data[one]).map(([one, field]) => ({ name: one, ...startOf(field) })).filter(({ words }) => words.length),
      styles: Object.keys(project.files).some((file) => file.endsWith('.css')),
    },
    also: about,
    stays,
    around: stays.length ? (at.path.findLast((one) => stays.every((other) => allParts([one]).some((inner) => inner.name === other)))?.name ?? null) : null,
    wider: list ? list.props.items : null,
    needs,
    unread,
  };
}
