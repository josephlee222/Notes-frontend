// Puts a part of one's own into a project: in its small project names become others until none meets one that is here already, and then the two are laid together.
import { blockOf } from '../blocks/catalogue.js';
import { picturesIn, renameCode, repath } from '../details/files.js';
import { turnTo } from '../templates/turn.js';
import { kindOf } from './catalogue.js';
import { withFrom } from './from.js';
import { codeOf, does, functionsIn, isCode } from './logic.js';
import { lower } from './names.js';
import { fieldsOf, findPart, freeName, partNames, placeOfScreen, putPart, renameData, renamePart, renameScreen, RESERVED, setLogic, setPlace } from './project.js';
import { blockPieces, joinBlocks, withCalls } from './pieces.js';
import { textsOf } from './words.js';

const SHARED = 'shared';
const entries = Object.entries;
const has = Object.hasOwn;
/** The files of what it does that both have: [its own, that of the project]. */
const meeting = (project, own, screen) => [['main', screen], [SHARED, SHARED]].filter(([mine, here]) => does(own.logic[mine]) && does(project.logic[here]));

/** Whether ownCode.js has to be there to put this in: [that] as `code` of putOwn. */
export const needsCode = (project, own, { screen }) => Object.values(own.logic).some(isCode) || meeting(project, own, screen).some(([, here]) => isCode(project.logic[here]));
/** The screens (and 'shared') whose blocks become code, as what it does can't be said in blocks. blocks: as in putOwn. */
export const turnsToCode = (project, own, { screen }, blocks) => {
  const now = asBlocks(project, own, screen, blocks);
  return meeting(project, now, screen).filter(([mine, here]) => isCode(now.logic[mine]) && !isCode(project.logic[here])).map(([, here]) => here);
};
/** Code that comes to blocks is made into blocks where it can be. */
const asBlocks = (project, own, screen, blocks) =>
  meeting(project, own, screen).reduce((now, [mine, here]) => {
    const made = blocks && isCode(own.logic[mine]) && !isCode(project.logic[here]) ? blocks(own.logic[mine].text, { project: own, name: mine }) : null;
    return made ? setLogic(now, mine, { use: 'blocks', text: '', blocks: made }) : now;
  }, own);

/** Whether one piece of data can be both: the same kind, and no field of both is of another kind. */
const isSameData = (a, b) => a.kind === b.kind && entries(a.fields || {}).every(([name, { kind }]) => !has(b.fields || {}, name) || b.fields[name].kind === kind);
/** The data that both have by name: [{ name, same: whether it can be one }]. */
export const clashOf = (project, own) => Object.keys(own.data).filter((name) => has(project.data, name)).map((name) => ({ name, same: isSameData(project.data[name], own.data[name]) }));

/** How much there is in a part from elsewhere that isn't known here, before tidy() drops it: { root: the part itself, parts, blocks }. */
export function unknownIn(raw) {
  const count = { root: false, parts: 0, blocks: 0 };
  const list = (v) => (Array.isArray(v) ? v : []);
  const screens = entries(raw?.screens || {});
  const parts = screens.flatMap(([, screen]) => list(screen?.parts));
  for (const part of parts) {
    if (!part || kindOf(part.type)) parts.push(...list(part?.parts));
    else count.parts++;
  }
  const root = list(raw?.screens?.main?.parts)[0];
  count.root = !!root && !kindOf(root.type);
  const blocks = Object.values(raw?.logic || {}).flatMap((logic) => list(logic?.blocks?.blocks?.blocks));
  for (const block of blocks) {
    if (!block) continue;
    if (!blockOf(block.type)) count.blocks++;
    blocks.push(...Object.values(block.inputs || {}).flatMap((input) => [input?.block, input?.shadow]), block.next?.block);
  }
  return count;
}

/** The names of all functions of a project. */
const functionsOf = (project) => Object.values(project.logic).flatMap((logic) => (isCode(logic) ? functionsIn(logic.text) : [...blockPieces(logic.blocks).makers.keys()]));
const freeFile = (name, taken) => {
  const has = new Set([...taken].map(lower));
  const base = name.replace(/\d*\.js$/, '').slice(0, 36);
  for (let n = 2; ; n++) if (!has.has(lower(`${base}${n}.js`))) return `${base}${n}.js`;
};
const filesOf = (project) => [...Object.keys(project.files), ...Object.keys(project.screens).map((name) => `${name}.js`)];

/** Pictures with the same name and something else in them get another one. Where one of several is meant ('pictures/dice-{dice}.svg') they all get the same letters in front. */
function renamePictures(project, own) {
  const differs = (name) => has(project.pictures, name) && project.pictures[name] !== own.pictures[name];
  const clashes = Object.keys(own.pictures).filter(differs);
  if (!clashes.length) return own;
  const change = (from, to, names) => ({ ...own, ...Object.fromEntries(['screens', 'logic', 'files', 'data'].map((key) => [key, repath(own[key], `pictures/${from}`, `pictures/${to}`)])), pictures: Object.fromEntries(entries(own.pictures).map(([name, url]) => [names(name), url])) });
  if (picturesIn(own).some(({ open, fits }) => open && clashes.some(fits))) {
    let n = 2;
    while (Object.keys(own.pictures).some((name) => has(project.pictures, `p${n}-${name}`))) n++;
    return change('', `p${n}-`, (name) => `p${n}-${name}`);
  }
  for (const name of clashes) {
    const [, base, end] = /^(.*?)\d*(\.\w+)$/.exec(name);
    let n = 2;
    while ([project, own].some(({ pictures }) => has(pictures, `${base}${n}${end}`))) n++;
    const to = `${base}${n}${end}`;
    own = change(name, to, (one) => (one === name ? to : one));
  }
  return own;
}
/** Files with the same name and something else in them get another one, and so do those that are called like a screen here. */
function renameFiles(project, own) {
  for (const name of Object.keys(own.files)) {
    const other = filesOf(project).find((one) => lower(one) === lower(name));
    if (other && !(other === name && project.files[name] === own.files[name])) own = renameCode(own, name, freeFile(name, [...filesOf(project), ...filesOf(own), ...RESERVED.map((one) => `${one}.js`)]));
  }
  return own;
}

/** What one file does goes to what the same one does here: { project, names: Map of a function -> its new name }. */
function joinLogic(project, own, mine, here, options, code) {
  const brought = own.logic[mine];
  const there = does(project.logic[here]) ? project.logic[here] : null;
  if (!does(brought)) return { project, names: new Map() };
  if (isCode(brought) || isCode(there)) {
    const { text, names } = code.joinCode(there ? codeOf(project, here).code : '', codeOf(own, mine).code, options);
    return { project: setLogic(project, here, { use: 'code', text }), names };
  }
  const { blocks, names } = joinBlocks(there?.blocks, brought.blocks, options);
  return { project: setLogic(project, here, { use: 'blocks', text: '', blocks }), names };
}
/** In what it brings, functions of "shared" are called by the names that they have now. */
function renameShared(own, names, code) {
  if (!names.size) return own;
  const change = (logic) => (isCode(logic) ? { ...logic, text: code.withImports(logic.text, names) } : { ...logic, blocks: withCalls(logic.blocks, names) });
  return {
    ...own,
    logic: Object.fromEntries(entries(own.logic).map(([name, logic]) => [name, name === SHARED ? logic : change(logic)])),
    files: Object.fromEntries(entries(own.files).map(([name, text]) => [name, name.endsWith('.js') ? code.withImports(text, names) : text])),
  };
}

/**
 * Put it where `to` says, as in putPart: { project, name: what it is called here, left: { pictures: [names], unread } }.
 *   join     data that is here by the same name is used, where it can be (clashOf); without it, what comes gets another name
 *   code     ownCode.js, where needsCode() says so
 *   blocks   blocks(code, { project, name }) gives the blocks (as Blockly saves them) that say the same, or null
 *   room     how many letters of pictures may still come; when there are more they stay out. unread: what it does has a mistake in it, and stayed out
 */
export function putOwn(project, given, to, { join = false, code, blocks, room = Infinity } = {}) {
  const left = { pictures: [], unread: false };
  if (!given.screens.main?.parts.length) return { project, name: null, left };
  let own = asBlocks(project, given, to.screen, blocks);
  const readable = Object.fromEntries(entries(own.logic).filter(([, logic]) => !isCode(logic) || code.codePieces(logic.text)));
  left.unread = Object.keys(readable).length < Object.keys(own.logic).length;
  own = turnTo({ ...own, logic: readable, name: '-' }, project.language); // (what it is called isn't one of its texts)

  own = renamePictures(project, own);
  for (const name of partNames(own)) if (partNames(project).includes(name)) own = renamePart(own, name, freeName(name, [...partNames(project), ...partNames(own)]));
  // (In a list, a field of its things comes before data of the same name.)
  const around = to.inside ? findPart(project, to.inside) : null;
  const hidden = around ? [...around.path, around.part].filter((part) => kindOf(part.type).repeats).flatMap((part) => Object.keys(fieldsOf(project, part.props.items) || {})) : [];
  const fields = Object.values({ ...project.data, ...own.data }).flatMap((field) => Object.keys(field.fields || {}));
  for (const name of Object.keys(own.data)) {
    const isFree = !has(project.data, name) || (join && isSameData(project.data[name], own.data[name]));
    if (!isFree || hidden.includes(name)) own = renameData(own, name, freeName(name, [name, ...Object.keys(project.data), ...Object.keys(own.data), ...fields]));
  }
  const place = placeOfScreen(project, to.screen);
  own = { ...own, data: Object.fromEntries(entries(own.data).map(([name, field]) => [name, field.keep === 'block' && place !== 'block' ? { ...field, keep: 'person' } : field])) };
  own = renameFiles(project, own);
  const screens = () => [...[project, own].flatMap(filesOf).map((file) => file.replace(/\.js$/, '')), ...RESERVED];
  for (const name of Object.keys(own.screens)) if (name !== 'main' && screens().filter((one) => lower(one) === lower(name)).length > 1) own = renameScreen(own, name, freeName(name, screens(), lower));
  own = renameScreen(own, 'main', to.screen);

  // What it does. First what is shared: what comes with it is called by its name there.
  const taken = [project, own].flatMap(functionsOf);
  const inBlocks = Object.entries(project.logic).filter(([name, logic]) => name !== SHARED && !isCode(logic)).flatMap(([, logic]) => [...blockPieces(logic.blocks).makers.keys()]);
  const shared = joinLogic(project, own, SHARED, SHARED, { avoid: new Set(inBlocks), taken }, code);
  let now = shared.project;
  own = renameFiles(project, renameShared(own, shared.names, code));
  if (now.logic[SHARED]) own = { ...own, logic: { ...own.logic, [SHARED]: now.logic[SHARED] } }; // (what is written in code from here on has to know them)
  const avoid = new Set(now.logic.shared ? functionsOf({ logic: { shared: now.logic.shared } }) : []);
  for (const name of Object.keys(own.screens)) now = joinLogic(now, own, name, name, { avoid: isCode(own.logic[name]) ? new Set() : avoid, taken }, code).project;

  // The rest.
  const { parts: [part] } = own.screens[to.screen];
  const isNew = (name) => !has(project.screens, name);
  const fresh = entries(own.pictures).filter(([name]) => !has(project.pictures, name));
  const fits = fresh.reduce((sum, [, url]) => sum + url.length, 0) <= room;
  if (!fits) left.pictures = fresh.map(([name]) => name);
  const words = { ...own.words, ...(own.language !== project.language && { [own.language]: Object.fromEntries(textsOf(own).map(({ text }) => [text, text])) }) };
  now = {
    ...now,
    screens: { ...now.screens, ...Object.fromEntries(entries(own.screens).filter(([name]) => isNew(name))) },
    data: { ...now.data, ...Object.fromEntries(entries(own.data).map(([name, field]) => [name, !has(now.data, name) ? field : field.fields ? { ...now.data[name], fields: { ...field.fields, ...now.data[name].fields } } : now.data[name]])) },
    files: { ...own.files, ...now.files },
    pictures: { ...now.pictures, ...(fits && Object.fromEntries(fresh)) },
    network: [...new Set([...now.network, ...own.network])],
    words: { ...now.words, ...Object.fromEntries(now.languages.filter((l) => words[l]).map((l) => [l, { ...words[l], ...now.words[l] }])) },
  };
  now = setPlace(now, place, { screens: [...now.places[place].screens, ...Object.keys(own.screens).filter(isNew)] });
  return { project: putPart(withFrom(now, own.from || []), part, to), name: part.name, left };
}
