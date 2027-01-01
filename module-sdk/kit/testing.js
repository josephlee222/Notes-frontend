// For the tests of a module, not for its pages: node:fs isn't in a browser.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OWN } from './words.js';

const STRING = `'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*"|\`(?:[^\`\\\\]|\\\\.)*\``;
const read = (s) => s.slice(1, -1).replace(/\\(?:u\{?([\da-f]{4,6})\}?|(.))/gi, (_, code, c) => (code ? String.fromCodePoint(parseInt(code, 16)) : c === 'n' ? '\n' : c));
const names = (text) => [...text.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((m) => m[1]).sort().join();

/** What stands between the commas, from here to the bracket that ends it: the arguments of a call, or the fields of an object. */
function partsFrom(code, at) {
  const string = new RegExp(STRING, 'y');
  const parts = [''];
  let depth = 0;
  while (at < code.length) {
    if (/^\\['"`]/.test(code.slice(at, at + 2))) return []; // (a call that stands in a text, as in a guide for developers, isn't one)
    string.lastIndex = at;
    const [bit] = string.exec(code) || [code[at]];
    if (/^[)\]}]$/.test(bit) && depth-- === 0) break;
    if (/^[([{]$/.test(bit)) depth++;
    if (bit === ',' && !depth) parts.push('');
    else parts[parts.length - 1] += bit;
    at += bit.length;
  }
  return parts;
}
/** The texts that this can be: of `done ? 'Open' : 'Done'` both. (Not what something is compared with, looked up by or made from.) */
function textsIn(part = '') {
  const found = part.matchAll(new RegExp(`[=!]==?\\s*(?:${STRING})|[\\w\\])]\\((?:${STRING}|[^()])*\\)|\\[(?:${STRING}|[^\\]])*\\]|(${STRING})`, 'g'));
  return [...found].flatMap(([, text]) => (text && !(text[0] === '`' && text.includes('${')) ? read(text) : []));
}

/**
 * What is wrong with the translations of a module, a line for each: expect(checkWords(import.meta.dirname, TEXTS)).toEqual([]). Every t('…') and tn(n, '…', '…') in its
 * files, and the title given to start(), needs one in every language, with the same {names}, unless the kit has it; and none may be left over.
 * texts: { ja: { … }, … }; more: words that are put together in another way, such as the names in a list: LISTS.map((l) => l.name).
 */
export function checkWords(folder, texts, more = []) {
  const files = readdirSync(folder, { recursive: true }).filter((f) => /\.(?:m?js|jsx)$/.test(f) && !/\.test\.\w+$|(?:^|[/\\])(?:texts|node_modules)\b/.test(f));
  const used = new Set(more);
  for (const file of files) {
    const code = readFileSync(join(folder, file), 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '');
    for (const { 0: call, 1: name, index } of code.matchAll(/(?<!function )\b(t|tn|start)\(/g)) {
      const given = partsFrom(code, index + call.length);
      // (Of a count, Japanese and Chinese have one form, under the second text.)
      if (name !== 'start') textsIn(given[name === 't' ? 0 : 2]).forEach((text) => used.add(text));
      else for (const field of given.flatMap((part) => (/^\s*\{/.test(part) ? partsFrom(part, part.indexOf('{') + 1) : []))) if (/^\s*title:/.test(field)) textsIn(field).forEach((text) => used.add(text));
    }
  }
  return Object.entries(texts).flatMap(([id, all]) => [
    ...[...used].filter((text) => text && !all[text] && !OWN[id]?.[text]).map((text) => `${id} has no "${text}"`),
    ...Object.keys(all).filter((text) => !used.has(text)).map((text) => `${id} has "${text}", which nothing uses`),
    ...Object.entries(all).filter(([text, own]) => names(text) !== names(own)).map(([text]) => `${id} has other {names} in "${text}"`),
  ]);
}
