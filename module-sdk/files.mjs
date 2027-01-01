// What of a module's folder goes into its package, for pack.mjs and preview.mjs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, needsBuild, pagesOf } from './build.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// Not part of a module, whatever the folder is also used for: notes about it, hidden files, tests, what only the preview shows, earlier packages.
const quiet = (name) => name === 'node_modules' || name === '.git' || name === '.DS_Store' || /\.zip$|\.(?:test|samples)\.(?:m?js|jsx)$/.test(name);

/**
 * { files, leftOut, pages }: Map of path -> bytes, what was left out of it, and how much each page fetches (of one that was joined). A module that uses JSX or a library is joined first (build.mjs, which throws
 * when that can't be done). Any other goes in as it is, with the newest notes-sdk.js.
 */
export async function filesOf(root) {
  const leftOut = [];
  const files = new Map();
  (function walk(folder) {
    for (const name of readdirSync(folder).sort()) {
      if (quiet(name)) continue;
      const file = join(folder, name);
      const path = relative(root, file).split(sep).join('/');
      if (name.startsWith('.') || /\.md$/i.test(name)) leftOut.push(path);
      else if (statSync(file).isDirectory()) walk(file);
      else files.set(path, readFileSync(file));
    }
  })(root);
  if (!needsBuild(files)) {
    files.set('notes-sdk.js', readFileSync(join(here, 'notes-sdk.js')));
    return { files, leftOut };
  }
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(files.get('module.json')));
    if (!pagesOf(manifest).length) throw new TypeError('"entry" is no text');
  } catch {
    // (rules.mjs says what is wrong with it. Nothing is wrong with the others: joined, they would be files that can be in a package.)
    for (const path of files.keys()) if (/\.jsx$/.test(path)) files.delete(path);
    return { files, leftOut };
  }
  return { leftOut: leftOut.filter((path) => path.startsWith('public/')), ...(await build(root, manifest, files)) };
}
