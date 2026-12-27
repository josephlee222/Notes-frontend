import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const fileOf = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
/** Every file that this one needs, through all the ones it imports. (The words of a language come when they are needed.) */
function needs(name, all = new Set()) {
  for (const [, file] of fileOf(name).matchAll(/^import [^;]*?from '\.\/([\w-]+\.js)';/gms)) {
    if (all.has(file)) continue;
    all.add(file);
    if (file !== 'notes-sdk.js') needs(file, all);
  }
  return all;
}

describe('pages', () => {
  it.each(['block.html', 'calc.html', 'panel.html'])('%s asks for all of its files at once', (page) => {
    const html = fileOf(page);
    const [, script] = /<script type="module" src="([\w-]+\.js)">/.exec(html);
    const listed = [...html.matchAll(/modulepreload" href="([\w-]+\.js)"/g)].map(([, file]) => file);
    expect(listed.sort()).toEqual([...needs(script)].sort());
  });
});
