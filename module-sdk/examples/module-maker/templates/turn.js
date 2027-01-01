// The same project, written in another of its languages: a template is made once, in English, and a person gets it with the texts in their own language. What is
// translated changes places with its translation; names of data, parts and screens stay. What can be picked, and the columns of a board, are kept in the data as they are written:
// so a text in a block or in the data that is one of them goes along.
import { quote } from '../model/print.js';
import { LANGUAGES, mapBlocks, partsOf } from '../model/project.js';
import { textsOf, wordOf } from '../model/words.js';
import { argsOf, blockOf } from '../blocks/catalogue.js';
import { PLACES, propsOf } from '../model/catalogue.js';

/** turnTo(project, 'ja'): a new project with language 'ja' and the others to translate into. One that has no such language stays as it is. */
export function turnTo(project, language) {
  if (language === project.language || !project.languages.includes(language)) return project;
  const others = LANGUAGES.filter((l) => l !== language && (l === project.language || project.languages.includes(l)));
  const words = Object.fromEntries(others.map((l) => [l, {}]));
  const turned = new Map(); // text -> what it is in the new language
  const give = (text, one) => {
    const now = wordOf(project, language, text) ?? text;
    turned.set(text, now);
    for (const l of others) {
      const word = l === project.language ? (one ? oneOrSeveral(one, text) : text) : wordOf(project, l, text);
      // (Two texts may be the same in the new language. Then the first one stays, in all the others.)
      if (word && !(now in words[l])) words[l][now] = word;
    }
  };
  for (const { text, one } of textsOf(project)) give(text, one);
  // (Translations of what isn't there any more come along.)
  for (const all of Object.values(project.words)) for (const text of Object.keys(all)) if (!turned.has(text)) give(text);

  const each = (object, fn) => Object.fromEntries(Object.entries(object).map(([name, value]) => [name, fn(value, name)]));
  const word = (text) => turned.get(text) ?? text;
  const picks = new Set(partsOf(project).flatMap(({ type, props }) => propsOf(type).filter(({ kind, key }) => kind === 'options' && Array.isArray(props[key])).flatMap(({ key }) => props[key])));
  const pick = (value) => (Array.isArray(value) ? value.map(pick) : value && typeof value === 'object' ? each(value, pick) : picks.has(value) ? word(value) : value);
  const inProps = (part) =>
    Object.fromEntries(Object.entries(part.props).map(([key, value]) => {
      const { kind } = propsOf(part.type).find((p) => p.key === key) || {};
      return [key, kind === 'text' ? word(value) : kind === 'options' && Array.isArray(value) ? value.map(word) : value];
    }));
  const inPart = (part) => ({ ...part, props: inProps(part), ...(part.parts && { parts: part.parts.map(inPart) }) });
  const inScreen = (screen) => ({ ...screen, title: word(screen.title), ...(screen.searchHint && { searchHint: word(screen.searchHint) }), parts: screen.parts.map(inPart), bar: screen.bar.map((b) => ({ ...b, label: word(b.label) })) });
  return {
    ...project,
    language,
    languages: others,
    words,
    name: word(project.name),
    summary: word(project.summary),
    places: each(project.places, (place, id) => (PLACES.some((p) => p.id === id) && place.title ? { ...place, title: word(place.title) } : place)),
    screens: each(project.screens, inScreen),
    data: each(project.data, (field) => (field.start == null ? field : { ...field, start: pick(field.start) })),
    logic: each(project.logic, (logic) => ({ ...logic, blocks: mapBlocks(logic.blocks, (block) => inBlock(block, word, picks)), text: inCode(logic.text, word) })),
    files: each(project.files, (body, name) => (name.endsWith('.js') ? inCode(body, word) : body)),
  };
}

function inBlock(block, word, picks) {
  const fields = { ...block.fields };
  for (const { field, write } of argsOf(blockOf(block.type) || {})) {
    if (!(field in fields)) continue;
    // (A text that is the same in every language only counts as words when data stands in it, see blocks/write/text.js. Those without are in no translation.)
    if (write === 'words' || (block.type === 'text' && (/\{/.test(fields[field]) || picks.has(fields[field])))) fields[field] = word(fields[field]);
    if (write === 'code') fields[field] = inCode(fields[field], word);
  }
  // (The one for a single thing isn't translated by itself: in the new language it is the same as for several.)
  if (block.type === 'several' && fields.TEXT !== block.fields.TEXT) fields.ONE = fields.TEXT;
  return block.fields ? { ...block, fields } : block;
}

const PIECE = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\[\s\S])*`|[\p{L}_$][\p{L}\p{N}_$]*|[\s\S]/gu;
const SAYS = new Set(['t', 'toast', 'confirm', 'ask', 'tell', 'choose', 'tn']);
const SHOWN = new Set(['ok', 'text', 'label', 'hint']); // what stands beside them: confirm('…', { ok: '…' })
const read = (s) => s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
/** The texts in code that people see, each as word(text) has it: the same ones that textsInCode() of model/words.js finds. */
export function inCode(code, word) {
  const around = [{ of: '', at: 0 }]; // the brackets that are open: what was called with them, and which of the things in them it is
  let name = ''; // the last word before this piece
  let key = '';
  let several = null; // the place of the one for a single thing, in tn(), until the one for several comes
  const out = [];
  for (const [piece] of String(code || '').matchAll(PIECE)) {
    const top = around.at(-1);
    if (/^\s$|^\/[/*]/.test(piece)) {
      out.push(piece);
      continue;
    }
    if ('([{'.includes(piece)) {
      around.push({ of: piece === '(' ? name : '', is: piece, at: 0, from: top });
      if (piece !== '(') around.at(-1).inChoose = piece === '[' && top.of === 'choose' && top.at === 1;
    } else if (')]}'.includes(piece) && around.length > 1) around.pop();
    else if (piece === ',') top.at++;
    const isText = /^['"`]/.test(piece);
    let now = piece;
    if (isText && piece[0] === '`' && piece.includes('${')) now = piece.replace(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, inner) => `\${${inCode(inner, word)}}`);
    else if (isText) {
      const text = read(piece);
      const [first, second, third] = [0, 1, 2].map((n) => top.at === n);
      const isShown = top.of === 'tn' ? third : (SAYS.has(top.of) && first) || (top.of === 'tell' && second) || top.inChoose || (top.is === '{' && SHOWN.has(key));
      if (top.of === 'tn' && second) several = out.length;
      if (isShown && word(text) !== text) {
        now = quote(word(text));
        if (top.of === 'tn' && several != null) out[several] = now;
      }
    }
    out.push(now);
    key = piece === ':' ? name : '';
    name = /^[\p{L}_$]/u.test(piece) || isText ? piece : '';
  }
  return out.join('');
}

/** '{n} book' and '{n} books' as one text, which is right for both: '{n} {plural(n, "book", "books")}'. */
function oneOrSeveral(one, several) {
  const [a, b] = [one.split(/(?<= )|(?= )/), several.split(/(?<= )|(?= )/)];
  let from = 0;
  while (from < Math.min(a.length, b.length) && a[from] === b[from]) from++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - from && a.at(-1 - end) === b.at(-1 - end)) end++;
  const [x, y] = [a, b].map((words) => words.slice(from, words.length - end).join(''));
  if (/["{}\\]/.test(x + y)) return several;
  return `${b.slice(0, from).join('')}{plural(n, "${x}", "${y}")}${end ? b.slice(-end).join('') : ''}`;
}
