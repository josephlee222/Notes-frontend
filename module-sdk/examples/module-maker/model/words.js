// All the words of a project that people read, and how far their translations are. The text itself is the key, as everywhere in the app: two buttons that say the
// same share one translation.
import { OWN } from '../../../kit/words.js';
import { WORDS } from '../made/words.js';
import { holes } from '../made/expr.js';
import { QUOTED as PIECES } from './inLogic.js';
import { codeOf } from './logic.js';
import { PLACES, propsOf } from './catalogue.js';
import { allParts } from './project.js';

const STRING = `(?<!\\\\)(?:'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*"|\`[^\`$\\\\]*\`)`; // (see QUOTED in inLogic.js)
const read = (s) => s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
const ONE = new RegExp(`\\b(?:t|toast|confirm|ask|tell|choose)\\(\\s*(${STRING})(?:\\s*,\\s*(${STRING}))?`, 'g');
const WHOLE = new RegExp(`^(?:${STRING})$`);
const MORE = new RegExp(`\\b(?:ok|text|label|hint)\\s*:\\s*(${STRING})`, 'g');

const withoutComments = (code) => String(code || '').replace(PIECES, (all) => (all[0] === '/' ? ' ' : all));
/** What a function is given wherever it is called, each as it is written: tn(n, 'a', 'b') is ['n', "'a'", "'b'"]. (Any of it may have brackets and words of its own. All in one go: there may be thousands in each other.) */
function givenTo(plain, called) {
  const calls = [];
  const open = []; // the brackets that are open: { given, from: where what comes next begins } of a call, and nothing for any other
  const take = (call, to, from) => call && (call.given.push(plain.slice(call.from, to).trim()), (call.from = from));
  for (const { 0: piece, index } of plain.matchAll(new RegExp(`${STRING}|\\b${called}\\(|[()[\\]{},]`, 'g'))) {
    if (piece === ',') take(open.at(-1), index, index + 1);
    else if (')]}'.includes(piece)) take(open.pop(), index);
    else if ('([{'.includes(piece)) open.push(null);
    else if (piece.startsWith(called)) open.push(calls[calls.push({ given: [], from: index + piece.length }) - 1]);
  }
  return calls.map(({ given }) => given);
}
/** What every tn() in the code is given: [one, several]. */
const pairsIn = (plain) => givenTo(plain, 'tn').map((given) => given.slice(1, 3)).filter((words) => words.length === 2 && words.every((one) => WHOLE.test(one))).map((words) => words.map(read));
/** The words in code that are shown to people: what t(), toast() and the other messages are given, as it is written there. */
export function textsInCode(code) {
  const plain = withoutComments(code);
  const found = new Set();
  for (const [all, one, two] of plain.matchAll(ONE)) {
    found.add(read(one));
    if (two && /^tell/.test(all)) found.add(read(two));
  }
  for (const [, several] of pairsIn(plain)) found.add(several);
  for (const [, list] of givenTo(plain, 'choose')) if (/^\[[^\]]*\]$/.test(list || '')) for (const [one] of list.matchAll(new RegExp(STRING, 'g'))) found.add(read(one));
  if (/\b(?:confirm|ask|choose)\(/.test(plain)) for (const [, one] of plain.matchAll(MORE)) found.add(read(one));
  return [...found];
}
/** What tn() is given, by the text for several: that is the one which gets translated. */
const onesInCode = (code) => new Map(pairsIn(withoutComments(code)).map(([one, several]) => [several, one]));

const QUOTED = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;
const COMPARED = new RegExp(`(?:[=<>]|\\bcontains\\b)\\s*(?:${QUOTED.source})`, 'g');
/** Whether what stands in {…} has words of its own that are shown: {plural(n, "glass", "glasses")}, {done ? "Done" : "Open"}. Not {sum(books, "pages")}. */
export const saysWords = (hole) => /\b(?:plural|if)\s*\(|\?|\bor\b/.test(hole) && (hole.replace(COMPARED, '').match(QUOTED) || []).some((words) => /\p{L}/u.test(words));
/** Whether there is anything to translate: not in '5' or '{glasses} / {goal}'. */
export const hasWords = (text) => /\p{L}/u.test(String(text).replace(/\{\{|\}\}|\{[^{}]*\}/g, '')) || holes(text).some(saysWords);

/**
 * All texts: [{ text, one?, where: [{ kind, name, type?, key? }] }], in the order in which people meet them. kind: 'name' and 'summary' of the module, 'place' (a title
 * in the app's menus), 'screen', 'bar', 'part', 'blocks' or 'code' (name: of the screen or the file). one: how it says it for a single thing, where the text is the
 * one for several (tn); Japanese and Chinese have one way for both.
 */
export function textsOf(project) {
  const all = new Map();
  const add = (text, where) => {
    if (typeof text !== 'string' || !text.trim() || !hasWords(text)) return;
    if (!all.has(text)) all.set(text, { text, where: [] });
    all.get(text).where.push(where);
  };
  add(project.name, { kind: 'name' });
  add(project.summary, { kind: 'summary' });
  for (const { id } of PLACES) {
    const place = project.places[id];
    if (!place) continue;
    if (id !== 'page' || place.title) add(place.title, { kind: 'place', name: id });
    for (const name of place.screens) {
      const screen = project.screens[name];
      add(screen.title, { kind: 'screen', name });
      if (screen.search) add(screen.searchHint, { kind: 'screen', name, key: 'searchHint' });
      for (const b of screen.bar) add(b.label, { kind: 'bar', name: b.name, screen: name });
      for (const part of allParts(screen.parts)) {
        for (const prop of propsOf(part.type)) {
          const value = part.props[prop.key];
          const where = { kind: 'part', name: part.name, type: part.type, key: prop.key, screen: name };
          if (prop.kind === 'text' && !prop.raw) add(value, where);
          if (prop.kind === 'options' && Array.isArray(value) && !part.props.from) value.forEach((v) => add(v, where));
        }
      }
      addLogic(name);
    }
  }
  addLogic('shared');
  for (const [name, body] of Object.entries(project.files)) if (name.endsWith('.js')) addCode(body, { kind: 'code', name });
  function addLogic(name) {
    const { code, use } = codeOf(project, name);
    addCode(code, { kind: use, name });
  }
  function addCode(code, where) {
    if (!code.trim()) return;
    textsInCode(code).forEach((text) => add(text, where));
    for (const [several, one] of onesInCode(code)) if (all.has(several) && one !== several) all.get(several).one = one;
  }
  return [...all.values()];
}

const ownOf = (all, text) => (all && Object.hasOwn(all, text) ? all[text] : undefined); // ("constructor" is a word, too)
/** The translation that the project itself has of a text, or undefined. */
export const ownWord = (project, language, text) => ownOf(project.words[language], text);
/** What a text is called in a language, without one of its own: what the kit knows already ('Cancel'), or nothing. */
export const builtIn = (language, text) => ownOf(WORDS[language], text) ?? ownOf(OWN[language], text);
/** The translation of a text, or undefined while there is none. */
export const wordOf = (project, language, text) => ownWord(project, language, text) || (project.language === 'en' ? builtIn(language, text) : undefined);

const bare = (hole) => hole.replace(/\s+/g, '');
const needed = (text) => [...new Map(holes(text).filter((h) => !saysWords(h)).map((h) => [bare(h), h])).values()];
const without = (these, those) => these.filter((h) => !those.some((other) => bare(other) === bare(h)));
/**
 * How what stands in {…} differs in a translation: { missing, more }, as written and without the brackets. It has to have the same, in any order and as often as it
 * likes. Only what says words itself ({plural(n, "glass", "glasses")}) is up to each language.
 */
export const holesOff = (text, word) => ({ missing: without(needed(text), needed(word)), more: without(needed(word), needed(text)) });
export const sameHoles = (text, word) => {
  const { missing, more } = holesOff(text, word);
  return !missing.length && !more.length;
};

/** How far a language is: { done, total, missing: [text], wrong: [text] }. */
export function progressOf(project, language, texts = textsOf(project)) {
  const missing = texts.filter(({ text }) => !wordOf(project, language, text)).map(({ text }) => text);
  const wrong = texts.filter(({ text }) => ownWord(project, language, text) && !sameHoles(text, ownWord(project, language, text))).map(({ text }) => text);
  return { done: texts.length - missing.length, total: texts.length, missing, wrong };
}
export const setWord = (project, language, text, word) => {
  const all = { ...project.words[language] };
  if (word) all[text] = word;
  else delete all[text];
  return { ...project, words: { ...project.words, [language]: all } };
};
/** What goes into the package: only what is used, in the order of the texts. */
export function packedWords(project) {
  const texts = textsOf(project).filter(({ where }) => where.some((w) => !['name', 'summary', 'place'].includes(w.kind)));
  const out = {};
  for (const language of project.languages) out[language] = Object.fromEntries(texts.map(({ text }) => [text, ownWord(project, language, text)]).filter(([, word]) => word));
  return out;
}
