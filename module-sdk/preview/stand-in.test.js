import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STANDS_IN } from './stand-in.js';

const repo = resolve(import.meta.dirname, '../..');
const ENDS = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
const IMPORT = /(?:import|export)\s+([\w*{}\s,$]+?)\s+from\s*'(\.[^']+)'|import\(\s*'(\.[^']+)'\s*\)/g;
const fileAt = (path) => ENDS.map((end) => path + end).find((file) => existsSync(file) && /\.\w+$/.test(file));
const short = (file) => relative(repo, file).replaceAll('\\', '/');
/** The names in `import a, { b, c as d } from`: ['default', 'b', 'c']. (Not of `* as all`: that loads whatever is there.) */
const namesIn = (text) => [...(/^[\w$]/.test(text) ? ['default'] : []), ...(/\{([^}]*)\}/.exec(text)?.[1].split(',') || []).map((name) => name.trim().split(' as ')[0]).filter(Boolean)];

/** What the preview takes from the app, all the way down: the files, [[name, file it is from, who wants it]], and what isn't there. */
function wanted() {
  const files = new Map();
  const names = [];
  const missing = [];
  (function read(file) {
    if (files.has(file) || !/\.jsx?$/.test(file)) return;
    files.set(file, readFileSync(file, 'utf8'));
    for (const [, what = '', a, b] of files.get(file).matchAll(IMPORT)) {
      const at = resolve(dirname(file), a || b);
      const instead = STANDS_IN[short(at).replace(/\.jsx?$/, '')];
      const from = instead ? join(import.meta.dirname, instead) : fileAt(at);
      if (!from) missing.push([a || b, short(file)]);
      // (The app's build sees to what the app's own files want of each other.)
      if (instead || (from && file.startsWith(import.meta.dirname))) names.push(...namesIn(what).map((name) => [name, short(from), short(file)]));
      if (!instead && from) read(from);
    }
  })(join(import.meta.dirname, 'start.js'));
  return { files, names, missing };
}
const has = (file, name) => new RegExp(name === 'default' ? 'export default|export \\{[^}]*\\bdefault\\b' : `export (?:const|class|(?:async )?function) ${name}\\b|export \\{[^}]*\\b${name}\\b`).test(readFileSync(join(repo, file), 'utf8'));

describe('the preview, when the app changes', () => {
  const { files, names, missing } = wanted();
  it('finds all that it takes from the app, and what stands in for a part has all that is asked of it', () => {
    expect(files.size).toBeGreaterThan(30);
    expect(names.length).toBeGreaterThan(20);
    expect(missing).toEqual([]);
    expect(names.filter(([name, from]) => !has(from, name))).toEqual([]);
  });
  it('stands in for parts that are there', () => {
    expect(Object.keys(STANDS_IN).filter((path) => !fileAt(join(repo, path)))).toEqual([]);
  });
  it('answers all calls to the server that the app makes for a module', () => {
    const start = files.get(join(import.meta.dirname, 'start.js'));
    const answered = [...start.matchAll(/\bObject\.assign\((Api|Asks|Gallery), \{(.*)\}\);/g)].flatMap(([, of, all]) => [...all.matchAll(/(?<=^ |, )(module\w+|offeredPackage|ask|takeBack|share|report)\b/g)].map(([name]) => `${of}.${name}`)).sort();
    const asked = [...files].filter(([file]) => short(file).startsWith('src/modules/')).flatMap(([, text]) => text.match(/\b(?:Api|Asks|Gallery)\.\w+/g) || []);
    // (Only an admin is asked whether to install a package that a module offers, and nobody is one in the preview.)
    const forAdmins = ['Api.installModule', 'Api.setModulePolicy', 'Api.setModule', 'Api.modules'];
    expect([...new Set(asked)].filter((name) => !forAdmins.includes(name)).sort()).toEqual(answered);
  });
});
