// What is different between two projects, as their files are (files.js): for people to look at before an answer takes the place of what they have.
import { commas, t } from '../../../kit/texts.js';
import { MOST, sameLines } from '../code/text.js';
import { allParts } from '../model/project.js';
import { ownWord, textsOf } from '../model/words.js';
import { languageName, partTitle, screenName } from '../problems/titles.js';
import { filesOf } from './files.js';
import { HEAD, isCode, nameOf, WORDS } from './format.js';
import { printOf } from './prints.js';

const SHOWN = 400; // lines of one file
const AROUND = 2; // lines that are the same, beside those that aren't

/** Every line of both: [{ sign: ' ' | '-' | '+', text }], what goes before what comes. */
function linesOf(before, after) {
  const [x, y] = [before, after].map((text) => (text ? text.split('\n') : []));
  const most = Math.min(x.length, y.length);
  let start = 0;
  while (start < most && x[start] === y[start]) start++;
  let end = 0;
  while (end < most - start && x.at(-1 - end) === y.at(-1 - end)) end++;
  const [a, b] = [x, y].map((all) => all.slice(start, all.length - end));
  const as = (sign, lines) => lines.map((text) => ({ sign, text }));
  const all = as(' ', x.slice(0, start));
  let [i, j] = [0, 0];
  for (const [nextI, nextJ] of [...(a.length * b.length > MOST ? [] : sameLines(a, b)), [a.length, b.length]]) {
    all.push(...as('-', a.slice(i, nextI)), ...as('+', b.slice(j, nextJ)), ...as(' ', a.slice(nextI, nextI + 1)));
    [i, j] = [nextI + 1, nextJ + 1];
  }
  return [...all, ...as(' ', x.slice(x.length - end))];
}
/** Only those that are different and a few around them; { sign: '…' } stands for what is left out. */
function near(lines) {
  const seen = new Set(lines.flatMap(({ sign }, i) => (sign === ' ' ? [] : Array.from({ length: AROUND * 2 + 1 }, (_, n) => i + n - AROUND))));
  return lines.flatMap((line, i) => (seen.has(i) ? [line] : i && !seen.has(i - 1) ? [] : [{ sign: '…', text: '' }]));
}
/** { plus, minus, lines, more } of a file: how many lines are new and gone, those to show, and how many there are besides. */
function shown(all) {
  const many = (sign) => all.filter((line) => line.sign === sign).length;
  const lines = near(all);
  return { plus: many('+'), minus: many('-'), lines: lines.slice(0, SHOWN), more: Math.max(0, lines.length - SHOWN) };
}

/** What was done to the parts of a screen and its buttons at the top, by what they are called for people: { new: ['Button “Add”'], changed, gone }. */
function partsOf(before, after) {
  const all = (screen) => new Map(screen ? [...allParts(screen.parts), ...screen.bar].map((part) => [part.name, part]) : []);
  const own = (part) => JSON.stringify({ ...part, parts: undefined });
  const [was, now] = [all(before), all(after)];
  const titles = (parts) => parts.map((part) => partTitle(part));
  return {
    new: titles([...now.values()].filter(({ name }) => !was.has(name))),
    changed: titles([...now.values()].filter((part) => was.has(part.name) && own(part) !== own(was.get(part.name)))),
    gone: titles([...was.values()].filter(({ name }) => !now.has(name))),
  };
}
/** Translations that are others now, of the texts that there are. */
function wordLines(before, after) {
  const texts = textsOf(after).map(({ text }) => text);
  return after.languages.filter((language) => language !== after.language).flatMap((language) =>
    texts.flatMap((text) => {
      const [was, now] = [before, after].map((project) => ownWord(project, language, text));
      if (was === now) return [];
      const line = (sign, word) => (word ? [{ sign, text: `${languageName(language)}: ${JSON.stringify(text)}: ${JSON.stringify(word)}` }] : []);
      return [...line('-', was), ...line('+', now)];
    }),
  );
}

/** What was done to the data in module.json, as with the parts of a screen: { new: ['goal', 'habits (group)'], changed, gone }, or nothing when it is the same. In brackets: fields of its things. */
function dataOf(...files) {
  const [was, now] = files.map((text) => JSON.parse(text).data || {});
  const fieldsIn = (data) => Object.entries(data?.fields || {});
  const only = (these, those) =>
    Object.entries(these).flatMap(([name, data]) => {
      if (!Object.hasOwn(those, name)) return [name];
      const fields = fieldsIn(data).map(([field]) => field).filter((field) => !those[name].fields?.[field]);
      return fields.length ? [`${name} (${commas(fields)})`] : [];
    });
  // (Without the fields that are only in one of them.)
  const own = (data, other) => JSON.stringify({ ...data, fields: fieldsIn(data).filter(([field]) => other.fields?.[field]) });
  const all = { new: only(now, was), changed: Object.keys(now).filter((name) => Object.hasOwn(was, name) && own(was[name], now[name]) !== own(now[name], was[name])), gone: only(was, now) };
  return Object.values(all).some(({ length }) => length) ? all : null;
}

/** What a file is called for people: "Settings · Layout". isData: it is about the data in module.json. */
export function titleOf(project, file, isData = false) {
  if (file === HEAD) return [t('Details'), ...(isData ? [t('Variables')] : [])].join(' · ');
  const name = nameOf(file);
  if (name === 'shared') return screenName(project, name);
  return project.screens[name] && !Object.hasOwn(project.files, file) ? [screenName(project, name), isCode(file) ? t('Logic') : t('Layout')].join(' · ') : file;
}

/**
 * [{ file, title, what, parts?, plus, minus, lines, more, byHand? }], in the order of the files; none for what is the same.
 *   title    "Settings · Layout", in the language of the app
 *   what     'new', 'changed' or 'gone'
 *   parts    of a screen or of the data: { new: ['Button “Add”', …], changed, gone }
 *   plus, minus   how many lines came and went
 *   lines    [{ sign: '+' | '-' | ' ' | '…', text }]: what is different with a few lines around it; '…' stands for those left out. more: how many aren't in it, of very many
 *   byHand   it isn't as it was when it was sent (sent: printsOf() of then), so what came in between goes
 */
export function changesOf(before, after, sent = null) {
  const [was, now] = [filesOf(before), filesOf(after)];
  const names = [...Object.keys(now), ...Object.keys(was).filter((file) => !Object.hasOwn(now, file))].filter((file) => was[file] !== now[file]);
  const files = names.map((file) => {
    const project = Object.hasOwn(now, file) ? after : before;
    const [old, own] = [before, after].map(({ screens }) => screens[nameOf(file)]);
    const parts = file === HEAD ? dataOf(was[file], now[file]) : file.endsWith('.json') ? partsOf(old, own) : null;
    return { file, title: titleOf(project, file, !!parts), what: !Object.hasOwn(was, file) ? 'new' : !Object.hasOwn(now, file) ? 'gone' : 'changed', ...(parts && { parts }), ...shown(linesOf(was[file], now[file])), ...(sent && Object.hasOwn(was, file) && sent[file] !== printOf(was[file]) && { byHand: true }) };
  });
  const words = wordLines(before, after);
  return [...files, ...(words.length ? [{ file: WORDS, title: t('Translations'), what: 'changed', ...shown(words) }] : [])];
}
