// Puts a project right that comes from a file, from storage or from an older version: what isn't understood goes, and what has to be there is. Everything else in the
// maker counts on it, so whatever is in the file, what comes out of here can be shown, changed, run and packed.
import { isPlain } from '../made/blockText.js';
import { KEEPS, KINDS, kindOf, PLACES, propsOf, startProps } from './catalogue.js';
import { fromList } from './from.js';
import { COLORS, FORMAT, freeName, idFrom, isName, LANGUAGES, lower, RESERVED } from './names.js';

const DEEP = 40; // no screen has parts in parts in parts this far down
const text = (v) => (typeof v === 'string' ? v : '');
const has = (object, key) => Object.hasOwn(object, key);
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
/** The entries of an object that are as they should be: each(raw.files, (body, name) => ...), which gives the value, or undefined for one that goes. */
const each = (object, fn) => Object.fromEntries(Object.entries(isPlain(object) ? object : {}).map(([key, v]) => [key, key === '__proto__' ? undefined : fn(v, key)]).filter(([, v]) => v !== undefined));
const list = (v) => (Array.isArray(v) ? v : []);
const icon = (v) => (isPlain(v) && text(v.d) ? { name: text(v.name), d: v.d } : undefined);

// ---- What is on the screens ----

/** What may stand in a property of this kind, or undefined. */
function propOf(value, prop) {
  if (!prop) return ['string', 'number', 'boolean'].includes(typeof value) ? value : undefined;
  switch (prop.kind) {
    case 'yesno':
      return typeof value === 'boolean' ? value : undefined;
    case 'number':
      return isNumber(value) ? value : typeof value === 'string' && value.trim() && Number.isFinite(+value) ? +value : undefined;
    case 'choice':
      return prop.options.some((o) => o.value === value) ? value : undefined;
    case 'icon':
      return icon(value);
    case 'options':
      return Array.isArray(value) ? value.filter((v) => ['string', 'number'].includes(typeof v)).map(String) : undefined;
    default:
      return typeof value === 'string' ? value : isNumber(value) ? String(value) : undefined;
  }
}
/** What can only be in parts of one kind (a tab) is a column anywhere else: with what is in it, and what a column has, too. */
export const asColumn = (part) => ({ ...part, type: 'column', props: each(part.props, (v, key) => (propsOf('column').some((prop) => prop.key === key) ? v : undefined)) });
/** In a part that only holds some (tabs), others go to the end of the first of those. There is one at least. */
function onlyThose({ only }, parts, names) {
  if (!only) return parts;
  const [own, others] = [true, false].map((is) => parts.filter((p) => only.includes(p.type) === is));
  if (!own.length) {
    const [type] = only;
    own.push({ type, name: freeName(type, names), props: startProps(type), parts: [] });
    names.add(own[0].name);
  }
  return others.length ? [{ ...own[0], parts: [...own[0].parts, ...others] }, ...own.slice(1)] : own;
}
function partsFrom(all, names, deep = 0, outer = null) {
  return (deep < DEEP ? list(all) : []).flatMap((raw) => {
    const { inside } = (isPlain(raw) && kindOf(raw.type)) || {};
    const p = inside && inside !== outer ? asColumn(raw) : raw;
    const kind = isPlain(p) && kindOf(p.type);
    if (!kind) return [];
    const name = freeName(isName(text(p.name)) ? p.name : p.type, names);
    names.add(name);
    const known = propsOf(p.type);
    return [{ type: p.type, name, props: each(p.props, (v, key) => propOf(v, known.find((one) => one.key === key))), ...(kind.holds && { parts: onlyThose(kind, partsFrom(p.parts, names, deep + 1, p.type), names) }) }];
  });
}
function screenFrom(s, names) {
  const { title, parts, bar, search, searchHint, wide, ...rest } = s;
  return {
    ...rest,
    title: text(title),
    parts: partsFrom(parts, names),
    bar: list(bar).filter(isPlain).map((b) => {
      const name = freeName(isName(text(b.name)) ? b.name : 'barButton', names);
      names.add(name);
      const { opens, icon: own, type: _, parts: _parts, props: _props, ...more } = b; // (by these one tells parts from buttons)
      return { ...more, name, label: text(b.label), ...(icon(own) && { icon: icon(own) }), ...(text(opens) && { opens }) };
    }),
    ...(isName(text(search)) && { search }),
    ...(text(searchHint) && { searchHint }),
    ...(wide === true && { wide }),
  };
}

// ---- What they do ----

/** A block as Blockly saves it, with what hangs on it. */
function blockFrom(raw) {
  if (!isPlain(raw) || !text(raw.type)) return undefined;
  const { fields, inputs, next, extraState, icons, ...rest } = raw;
  const inside = each(inputs, (input) => {
    const [block, shadow] = [blockFrom(input?.block), blockFrom(input?.shadow)];
    return block || shadow ? { ...(shadow && { shadow }), ...(block && { block }) } : undefined;
  });
  const after = blockFrom(next?.block);
  return {
    ...rest,
    ...(isPlain(extraState) && { extraState }),
    ...(isPlain(icons) && { icons }),
    ...(isPlain(fields) && { fields: each(fields, (v) => (v == null ? undefined : v)) }),
    ...(Object.keys(inside).length && { inputs: inside }),
    ...(after && { next: { block: after } }),
  };
}
function blocksFrom(raw) {
  if (!isPlain(raw)) return null;
  const { blocks, workspaceComments, ...rest } = raw;
  return {
    ...rest,
    ...(isPlain(blocks) && { blocks: { ...blocks, blocks: list(blocks.blocks).flatMap((block) => blockFrom(block) ?? []) } }),
    ...(Array.isArray(workspaceComments) && { workspaceComments: workspaceComments.filter((c) => isPlain(c) && typeof (c.text ?? '') === 'string') }),
  };
}

// ---- Data ----

/** Whether data of this kind can start with this. */
const STARTS = {
  number: isNumber,
  text: (v) => typeof v === 'string',
  date: (v) => typeof v === 'string',
  yesno: (v) => typeof v === 'boolean',
  list: (v) => Array.isArray(v) && v.every((one) => ['string', 'number', 'boolean'].includes(typeof one)),
  records: (v) => Array.isArray(v) && v.every(isPlain),
};
function fieldFrom(f) {
  const kind = isPlain(f) && KINDS.find((k) => k.kind === f.kind);
  if (!kind) return undefined;
  const { keep, daily, fields, start, ...rest } = f;
  return {
    ...rest,
    keep: KEEPS.some((k) => k.keep === keep) ? keep : 'person',
    start: STARTS[kind.kind](start) ? start : structuredClone(kind.start),
    ...(daily === true && { daily }),
    ...(kind.kind === 'records' && { fields: each(fields, (one, name) => (isName(name) && isPlain(one) && has(STARTS, text(one.kind)) ? one : undefined)) }),
  };
}

// ---- Files ----

const FILE = /^[\p{L}\p{N}_$][\p{L}\p{N}_$-]{0,39}\.(?:js|css)$/u;
const OWN_FILES = ['kit.js', 'kit.css', ...RESERVED.map((name) => `${name}.js`)];
/** Names of files that differ from each other, and not only in capitals: a package can't hold both. */
function filesFrom(raw, screens) {
  const taken = new Set([...OWN_FILES, ...screens.map((name) => `${lower(name)}.js`)]);
  return each(raw, (body, name) => {
    if (typeof body !== 'string' || !FILE.test(name) || taken.has(lower(name))) return undefined;
    taken.add(lower(name));
    return body;
  });
}
const PICTURE = /^[\p{L}\p{N}_$][\p{L}\p{N}_$.-]{0,79}\.(?:webp|png|jpe?g|gif|svg)$/iu;
/** The address of a picture, if there can be a picture behind it. */
function isPicture(url) {
  const [, encoding, body] = /^data:image\/[\w.+-]+(?:;(?!base64,)[\w.+-]+=[\w.+-]+)*(;base64)?,(.*)$/s.exec(text(url)) || [];
  if (body == null) return false;
  if (encoding) return body.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(body);
  try {
    return !!decodeURIComponent(body);
  } catch {
    return false;
  }
}

/** The project that is meant by this. Throws when it is none at all, or one of a newer maker. */
export function tidy(raw) {
  if (!isPlain(raw)) throw new Error('This is not a module that was made here');
  if (raw.format > FORMAT) throw new Error('This module was made with a newer version of the maker');
  const names = new Set();
  const screens = each(raw.screens, (s, name) => (isName(name) && !RESERVED.includes(name) && isPlain(s) ? screenFrom(s, names) : undefined));
  const empty = () => ({ title: '', parts: [], bar: [] });

  const placed = new Set();
  const places = {};
  for (const { id } of PLACES) {
    const place = isPlain(raw.places) && raw.places[id];
    if (!isPlain(place)) continue;
    const own = list(place.screens).filter((name) => typeof name === 'string' && has(screens, name) && !placed.has(name) && placed.add(name));
    if (!own.length) {
      const name = freeName(id === 'page' ? 'main' : `${id}Screen`, Object.keys(screens));
      screens[name] = empty();
      placed.add(name);
      own.push(name);
    }
    const { title, language, template, ...rest } = place;
    places[id] = { ...rest, ...(text(title) && { title }), ...(text(language) && { language }), ...(text(template) && { template }), screens: own };
  }
  if (!Object.keys(places).length) {
    // (Nowhere to show: then all of its screens are on a page.)
    if (!Object.keys(screens).length) screens.main = empty();
    places.page = { screens: Object.keys(screens) };
    places.page.screens.forEach((name) => placed.add(name));
  }

  const language = LANGUAGES.includes(raw.language) ? raw.language : 'en';
  const id = text(raw.id);
  const all = each(screens, (s, name) => (placed.has(name) ? s : undefined));
  const from = fromList(raw.from);
  return {
    format: FORMAT,
    id: /^[a-z][a-z0-9-]{2,31}$/.test(id) ? id : id || text(raw.name) ? idFrom(id || raw.name) : 'my-module',
    name: text(raw.name).trim() ? raw.name : 'My module',
    version: text(raw.version) || '1.0.0',
    summary: text(raw.summary),
    author: text(raw.author),
    color: COLORS.includes(raw.color) || /^#[0-9a-f]{6}$/i.test(text(raw.color)) ? raw.color : COLORS[0],
    icon: icon(raw.icon) ?? null,
    language,
    languages: [...new Set(list(raw.languages))].filter((l) => LANGUAGES.includes(l) && l !== language),
    words: each(raw.words, (words, l) => (LANGUAGES.includes(l) && isPlain(words) ? each(words, (word) => text(word) || undefined) : undefined)),
    data: each(raw.data, (f, name) => (isName(name) ? fieldFrom(f) : undefined)),
    places,
    screens: all,
    logic: each(raw.logic, (l, name) => ((name === 'shared' || placed.has(name)) && isPlain(l) ? { use: l.use === 'code' ? 'code' : 'blocks', blocks: blocksFrom(l.blocks), text: text(l.text) } : undefined)),
    files: filesFrom(raw.files, Object.keys(all)),
    pictures: each(raw.pictures, (url, name) => (PICTURE.test(name) && isPicture(url) ? url : undefined)),
    network: [...new Set(list(raw.network).filter((n) => typeof n === 'string'))],
    asks: [...new Set(list(raw.asks).filter((n) => typeof n === 'string'))],
    ...(from.length && { from }),
  };
}
