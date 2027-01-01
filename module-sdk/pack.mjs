#!/usr/bin/env node
// Pack a module folder into the zip an admin installs (Admin › Features › Install module).
//   node module-sdk/pack.mjs module-sdk/examples/kanban            -> kanban-<version>.zip in the current folder
//   node module-sdk/pack.mjs <folder> <out.zip>
// The newest notes-sdk.js is put in the package (next to module.json), so pages import './notes-sdk.js'. A module that uses
// JSX or a library (the kit, React, MUI) is first joined into a few small files (build.mjs); any other goes in as it is, and
// then nothing needs installing. Before packing it says what the server would refuse (no zip then) and what would install but
// not work (rules.mjs).
import { statSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import process from 'node:process';
import { filesOf } from './files.mjs';
import { check, LIMITS } from './rules.mjs';
import { makeZip } from './zip.mjs';

const [dir, outArg] = process.argv.slice(2);
/** Say what is in the way, and stop without a zip. */
function stop(...lines) {
  console.error(lines.join('\n'));
  process.exit(1);
}
if (!dir) stop('Usage: node module-sdk/pack.mjs <module folder> [out.zip]');
const root = resolve(dir);
if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) stop(`There is no folder ${root}`);

let packed;
try {
  packed = await filesOf(root);
} catch (e) {
  stop(`Not packed. ${e.message}`);
}
const { files, leftOut, pages } = packed;

const { errors, warnings, hints } = check(files);
const bullets = (lines) => lines.map((line) => `  - ${line}`);
if (leftOut.length) console.log(`Left out: ${leftOut.join(', ')}`);
if (warnings.length) console.warn([`These won't work in the app:`, ...bullets(warnings)].join('\n'));
if (hints.length) console.log(['Some texts show as they are written where the others are translated:', ...bullets(hints)].join('\n'));
if (errors.length) stop(`Not packed. First put this right:`, ...bullets(errors));
const manifest = JSON.parse(new TextDecoder().decode(files.get('module.json')));

// (Always as from the same day, so the same files give the same zip.)
const zip = await makeZip(files, (data) => deflateRawSync(data, { level: 9 }));
if (zip.length > LIMITS.zipMB * 1024 * 1024) stop(`Not packed: the zip is ${(zip.length / 1024 / 1024).toFixed(1)} MB, and a package may be up to ${LIMITS.zipMB} MB`);
const out = resolve(outArg || `${manifest.id}-${manifest.version}.zip`);
writeFileSync(out, zip);
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
console.log(`${basename(out)}: ${files.size} files, ${kb(zip.length)}`);
if (pages) console.log(['To open, each page fetches:', ...pages.map((p) => `  ${p.path}  ${kb(p.size)} in ${p.files} files`)].join('\n'));
