// The words that the parts have themselves: each one has to be there in every language. (Those of the kit are the kit's.)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { OWN } from '../../../kit/words.js';
import { WORDS as MORE } from './parts/moreWords.js';
import { WORDS } from './words.js';

const read = (file) => readFileSync(join(import.meta.dirname, file), 'utf8');
/** All that is said in these files. */
function saidIn(files) {
  const code = files.map((file) => read(file).replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '')).join('\n');
  const calls = [...code.matchAll(/(?<![\w.$])(?:own|ownN|t|tn|p\.words|lookUp)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)];
  return [...new Set(calls.flatMap(([, given]) => [...given.matchAll(/'((?:[^'\\\n]|\\.)+)'|"([^"\n]+)"/g)].map(([, a, b]) => (a ?? b).replace(/\\'/g, "'"))).filter((text) => /^[{A-Z]/.test(text)))];
}

it('all that the parts say has a translation, and what is not in the small build does not count for it', () => {
  const large = [...read('parts/more.js').matchAll(/from '\.\/(\w+)\.js'/g)].map(([, name]) => join('parts', `${name}.js`)).filter((file) => !/index|moreWords/.test(file));
  const files = readdirSync(import.meta.dirname, { recursive: true }).filter((file) => /\.js$/.test(file) && !/\.test\.js$|words\.js$/i.test(file));
  const [small, more] = [saidIn(files.filter((file) => !large.includes(file))), saidIn(large)];
  expect([small.length > 10, more.length > 0]).toEqual([true, true]);
  for (const id of Object.keys(MORE)) {
    expect([id, small.filter((text) => !WORDS[id][text] && !OWN[id][text])]).toEqual([id, []]);
    expect([id, more.filter((text) => !WORDS[id][text] && !OWN[id][text] && !MORE[id][text])]).toEqual([id, []]);
  }
});

it('the texts that lists of 2.0.0 started with still have a translation: projects from then have them', () => {
  for (const id of Object.keys(MORE)) expect([id, WORDS[id]['Nothing here yet']]).toEqual([id, expect.any(String)]);
});
