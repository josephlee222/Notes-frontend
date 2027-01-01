// The names in a project: what they can be, and how one is made from words. Names are what things are called in code and sums, so they have to be words that both know.

/** Of a project. 2: with parts that older makers don't know. Those say so, and don't take such parts for rubbish. */
export const FORMAT = 2;
export const LANGUAGES = ['en', 'ja', 'zh-Hans', 'zh-Hant'];
export const COLORS = ['#1a73e8', '#1b7f4b', '#c2571a', '#7b4fc9', '#b3386b', '#00838f', '#5f6368', '#9a5b00'];
/** What can't be the name of a screen: these are files of every package, or words of the language. */
export const RESERVED = ['page', 'panel', 'block', 'action', 'project', 'words', 'kit', 'shared', 'module', 'maker', 'index'];
/** What these words mean in code and sums is the kit's, so nothing else can be called so. */
export const TAKEN = 'item index given note screen data when part go back t tn'.split(' ');
const WORDS = new Set([...'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await async of and or not contains nothing arguments eval undefined NaN Infinity'.split(' '), ...TAKEN]);
// (Of the numbers only those that JavaScript takes: "m²" is no name there. And no $: what a module keeps for itself starts with one.)
export const NAME = /^[\p{L}_][\p{L}\p{Nd}_]{0,39}$/u;
/** Whether a name can be used in code and sums. (Every object has a "constructor" and the like already.) */
export const isName = (name) => NAME.test(name) && !WORDS.has(name) && !(name in {});

/** A name from words: 'Add a glass' -> 'addAGlass'. What is left of a text that has no letters for it is `otherwise`. */
export function nameFrom(words, otherwise = 'thing') {
  const parts = String(words || '').normalize('NFC').replace(/\{[^}]*\}/g, ' ').match(/[\p{L}\p{Nd}]+/gu) || [];
  const name = parts.slice(0, 4).map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p[0].toLowerCase() + p.slice(1))).join('').replace(/\p{M}+|^\p{Nd}+/gu, '');
  const short = [...name].slice(0, 30).join(''); // (as letters: some are two of JavaScript's)
  return isName(short) ? short : otherwise;
}
const same = (name) => name;
const counted = new WeakMap(); // a Set of names -> how far the numbers behind each are taken
/** The same name, or with the first number behind it that is free. as(name): what has to be different, lower for names of files. (A Set that only grows is quick, also with thousands in it.) */
export function freeName(name, taken, as = same) {
  const has = taken instanceof Set && as === same ? taken : new Set([...taken].map(as));
  if (!has.has(as(name)) && isName(name)) return name;
  // (With room for the number: a name can only be so long.)
  const short = [...name.replace(/\d+$/, '')].slice(0, 34).join('');
  const base = isName(`${short}2`) ? short : 'thing';
  if (!counted.has(has)) counted.set(has, new Map());
  let n = counted.get(has).get(base) || 2;
  while (has.has(as(`${base}${n}`))) n++;
  counted.get(has).set(base, n);
  return `${base}${n}`;
}
export const lower = (name) => name.toLowerCase();
/** An id for module.json: 'Water tracker' -> 'water-tracker'. */
export function idFrom(name) {
  const id = String(name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 32).replace(/-+$/, '');
  return id.length > 2 ? id : `my-module${id ? `-${id}` : ''}`.slice(0, 32);
}
