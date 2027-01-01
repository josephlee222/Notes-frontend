// The words that the parts have themselves: each one has to be there in every language, and none that nothing says. (Those of the kit are the kit's.)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { OWN } from '../../../kit/words.js';
import { WORDS } from './words.js';

it('all that the parts say has a translation', () => {
  const files = readdirSync(import.meta.dirname, { recursive: true }).filter((file) => /\.js$/.test(file) && !/\.test\.js$|^words\.js$/.test(file));
  const code = files.map((file) => readFileSync(join(import.meta.dirname, file), 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '')).join('\n');
  const said = new Set([...code.matchAll(/(?<![\w.$])(?:own|ownN|t|tn|p\.words|lookUp)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].flatMap(([, given]) => [...given.matchAll(/'((?:[^'\\\n]|\\.)+)'|"([^"\n]+)"/g)].map(([, a, b]) => (a ?? b).replace(/\\'/g, "'"))).filter((text) => /^[{A-Z]/.test(text)));
  expect(said.size).toBeGreaterThan(10);
  for (const [id, words] of Object.entries(WORDS)) if (id !== 'en') expect([id, [...said].filter((text) => !words[text] && !OWN[id][text])]).toEqual([id, []]);
});
