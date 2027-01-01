// All the words of a project that people read, and how far their translations are. The text itself is the key, as everywhere in the app: two buttons that say the
// same share one translation.
import { OWN } from '../../../kit/words.js';
import { WORDS } from '../made/words.js';
import { holes } from '../made/expr.js';
import { codeOf } from './logic.js';
import { PLACES, propsOf } from './catalogue.js';
import { allParts } from './project.js';

const STRING = `'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*"|\`[^\`$\\\\]*\``;
const read = (s) => s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
const ONE = new RegExp(`\\b(?:t|toast|confirm|ask|tell|choose)\\(\\s*(${STRING})(?:\\s*,\\s*(${STRING}))?`, 'g');
const TWO = new RegExp(`\\btn\\([^'"]+?,\\s*(${STRING}),\\s*(${STRING})`, 'g');
const LIST = new RegExp(`\\bchoose\\(\\s*(?:${STRING})\\s*,\\s*\\[([^\\]]*)\\]`, 'g');
const MORE = new RegExp(`\\b(?:ok|text|label|hint)\\s*:\\s*(${STRING})`, 'g');

const withoutComments = (code) => String(code || '').replace(new RegExp(`${STRING}|\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*`, 'g'), (all) => (all[0] === '/' ? ' ' : all));
/** The words in code that are shown to people: what t(), toast() and the other messages are given, as it is written there. */
export function textsInCode(code) {
  const plain = withoutComments(code);
  const found = new Set();
  for (const [all, one, two] of plain.matchAll(ONE)) {
    found.add(read(one));
    if (two && /^tell/.test(all)) found.add(read(two));
  }
  for (const [, , several] of plain.matchAll(TWO)) found.add(read(several));
  for (const [, list] of plain.matchAll(LIST)) for (const [one] of list.matchAll(new RegExp(STRING, 'g'))) found.add(read(one));
  if (/\b(?:confirm|ask|choose)\(/.test(plain)) for (const [, one] of plain.matchAll(MORE)) found.add(read(one));
  return [...found];
}
/** Whether there is anything to translate: not in '5' or '{glasses} / {goal}'. */
export const hasWords = (text) => /\p{L}/u.test(String(text).replace(/\{\{|\}\}|\{[^{}]*\}/g, ''));

/**
 * All texts: [{ text, where: [{ kind, name, type?, key? }] }], in the order in which people meet them. kind: 'name' and 'summary' of the module, 'place' (a title
 * in the app's menus), 'screen', 'bar', 'part', 'blocks' or 'code' (name: of the screen or the file).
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
          if (prop.kind === 'text') add(value, where);
          if (prop.kind === 'options' && Array.isArray(value) && !part.props.from) value.forEach((v) => add(v, where));
        }
      }
      addLogic(name);
    }
  }
  addLogic('shared');
  for (const [name, body] of Object.entries(project.files)) if (name.endsWith('.js')) textsInCode(body).forEach((text) => add(text, { kind: 'code', name }));
  function addLogic(name) {
    const { code, use } = codeOf(project, name);
    textsInCode(code).forEach((text) => add(text, { kind: use, name }));
  }
  return [...all.values()];
}

/** What a text is called in a language, without one of its own: what the kit knows already ('Cancel'), or nothing. */
export const builtIn = (language, text) => WORDS[language]?.[text] ?? OWN[language]?.[text];
/** The translation of a text, or undefined while there is none. */
export const wordOf = (project, language, text) => project.words[language]?.[text] || (project.language === 'en' ? builtIn(language, text) : undefined);

const sorted = (text) => holes(text).map((h) => h.replace(/\s+/g, '')).sort().join('|');
/** What is in {…} in the one and not in the other: a translation has to have the same, in any order. */
export const sameHoles = (text, other) => sorted(text) === sorted(other);

/** How far a language is: { done, total, missing: [text], wrong: [text] }. */
export function progressOf(project, language, texts = textsOf(project)) {
  const missing = texts.filter(({ text }) => !wordOf(project, language, text)).map(({ text }) => text);
  const wrong = texts.filter(({ text }) => project.words[language]?.[text] && !sameHoles(text, project.words[language][text])).map(({ text }) => text);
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
  for (const language of project.languages) out[language] = Object.fromEntries(texts.map(({ text }) => [text, project.words[language]?.[text]]).filter(([, word]) => word));
  return out;
}
