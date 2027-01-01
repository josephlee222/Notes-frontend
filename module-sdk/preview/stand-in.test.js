import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { STANDS_IN } from './stand-in.js';

const repo = resolve(import.meta.dirname, '../..');
const ENDS = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
const IMPORT = /(?:import|export)\s+([\w*{}\s,$]+?)\s+from\s*'(\.[^']+)'|import\(\s*'(\.[^']+)'\s*\)/g;

/** What the preview takes from the app, all the way down: [[name, file it is from, who wants it]]. */
function wanted() {
  const seen = new Set();
  const out = [];
  (function read(file) {
    if (seen.has(file) || !/\.jsx?$/.test(file)) return;
    seen.add(file);
    for (const [, names = '', a, b] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      const at = resolve(dirname(file), a || b);
      const instead = STANDS_IN[at.replace(/\.jsx?$/, '').slice(repo.length + 1).replaceAll('\\', '/')];
      if (!instead) read(ENDS.map((end) => at + end).find((path) => existsSync(path) && /\.\w+$/.test(path)) || '');
      else for (const name of /\{([^}]*)\}/.exec(names)?.[1].split(',') || []) if (name.trim()) out.push([name.trim().split(' as ')[0], instead, file.slice(repo.length + 1)]);
    }
  })(join(import.meta.dirname, 'App.jsx'));
  return out;
}

it('what stands in for a part of the app has all that is asked of it', () => {
  const all = wanted();
  expect(all.length).toBeGreaterThan(10);
  expect(all.filter(([name, from]) => !new RegExp(`export (?:const|(?:async )?function) ${name}\\b`).test(readFileSync(join(import.meta.dirname, from), 'utf8')))).toEqual([]);
});
