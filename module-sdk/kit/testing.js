// For the tests of a module, not for its pages: node:fs isn't in a browser.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OWN } from './words.js';

const STRING = `'(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*"`;
const read = (s) => s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
const names = (text) => [...text.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((m) => m[1]).sort().join();

/**
 * What is wrong with the translations of a module, a line for each: expect(checkWords(import.meta.dirname, TEXTS)).toEqual([]). Every t('…') and tn(n, '…', '…') in its
 * files, and the title given to start(), needs one in every language, with the same {names}, unless the kit has it; and none may be left over.
 * texts: { ja: { … }, … }; more: words that are put together in another way, such as the names in a list: LISTS.map((l) => l.name).
 */
export function checkWords(folder, texts, more = []) {
  const files = readdirSync(folder, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/\.test\.jsx?$|(?:^|[/\\])(?:texts|node_modules)\b/.test(f));
  const used = new Set(more);
  for (const file of files) {
    const code = readFileSync(join(folder, file), 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '');
    for (const [, one] of code.matchAll(new RegExp(`\\bt\\(\\s*(${STRING})`, 'g'))) used.add(read(one));
    for (const [, one] of code.matchAll(new RegExp(`\\bstart\\(\\{[^}]*?\\btitle:\\s*(${STRING})`, 'g'))) used.add(read(one));
    for (const [, one] of code.matchAll(new RegExp(`\\btn\\([^'"]+?,\\s*(?:${STRING}),\\s*(${STRING})`, 'g'))) used.add(read(one));
  }
  return Object.entries(texts).flatMap(([id, all]) => [
    ...[...used].filter((text) => !all[text] && !OWN[id]?.[text]).map((text) => `${id} has no "${text}"`),
    ...Object.keys(all).filter((text) => !used.has(text)).map((text) => `${id} has "${text}", which nothing uses`),
    ...Object.entries(all).filter(([text, own]) => names(text) !== names(own)).map(([text]) => `${id} has other {names} in "${text}"`),
  ]);
}
