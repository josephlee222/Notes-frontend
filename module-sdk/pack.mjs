#!/usr/bin/env node
// Pack a module folder into the zip an admin installs (Admin › Features › Install module).
//   node module-sdk/pack.mjs module-sdk/examples/kanban            -> kanban-<version>.zip in the current folder
//   node module-sdk/pack.mjs <folder> <out.zip>
// The newest notes-sdk.js is put in the package (next to module.json), so pages import './notes-sdk.js'. Before that it
// says what the server would refuse (no zip then) and what would install but not work (rules.mjs).
// No dependencies: a small zip writer on node:zlib.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { check, LIMITS } from './rules.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const [dir, outArg] = process.argv.slice(2);
/** Say what is in the way, and stop without a zip. */
function stop(...lines) {
  console.error(lines.join('\n'));
  process.exit(1);
}
if (!dir) stop('Usage: node module-sdk/pack.mjs <module folder> [out.zip]');
const root = resolve(dir);
if (!statSync(root, { throwIfNoEntry: false })?.isDirectory()) stop(`There is no folder ${root}`);

// Not part of a module, whatever the folder is also used for: notes about it, hidden files, tests, earlier packages.
const quiet = (name) => name === 'node_modules' || name === '.git' || name === '.DS_Store' || /\.zip$|\.test\.m?js$/.test(name);
const leftOut = [];
const files = new Map();
(function walk(d) {
  for (const name of readdirSync(d).sort()) {
    if (quiet(name)) continue;
    const p = join(d, name);
    const path = relative(root, p).split(sep).join('/');
    if (name.startsWith('.') || /\.md$/i.test(name)) leftOut.push(path);
    else if (statSync(p).isDirectory()) walk(p);
    else files.set(path, readFileSync(p));
  }
})(root);
files.set('notes-sdk.js', readFileSync(join(here, 'notes-sdk.js')));

const { errors, warnings, hints } = check(files);
const bullets = (lines) => lines.map((line) => `  - ${line}`);
if (leftOut.length) console.log(`Left out: ${leftOut.join(', ')}`);
if (warnings.length) console.warn([`These won't work in the app:`, ...bullets(warnings)].join('\n'));
if (hints.length) console.log(['Some texts show as they are written where the others are translated:', ...bullets(hints)].join('\n'));
if (errors.length) stop(`Not packed. First put this right:`, ...bullets(errors));
const manifest = JSON.parse(new TextDecoder().decode(files.get('module.json')));

// Zip: local headers + data, then the central directory. Fixed date (1 Jan 2026) so the same files give the same zip.
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
const locals = [];
const centrals = [];
let offset = 0;
for (const [name, data] of files) {
  const nameBuf = Buffer.from(name, 'utf8');
  const packed = deflateRawSync(data, { level: 9 });
  const store = packed.length >= data.length;
  const body = store ? data : packed;
  const crc = crc32(data);
  const head = Buffer.alloc(30);
  head.writeUInt32LE(0x04034b50, 0);
  head.writeUInt16LE(20, 4);
  head.writeUInt16LE(0x0800, 6); // UTF-8 names
  head.writeUInt16LE(store ? 0 : 8, 8);
  head.writeUInt16LE(DOS_TIME, 10);
  head.writeUInt16LE(DOS_DATE, 12);
  head.writeUInt32LE(crc, 14);
  head.writeUInt32LE(body.length, 18);
  head.writeUInt32LE(data.length, 22);
  head.writeUInt16LE(nameBuf.length, 26);
  head.writeUInt16LE(0, 28);
  locals.push(head, nameBuf, body);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE(0x0314, 4); // made by Unix, zip 2.0
  cen.writeUInt16LE(20, 6);
  cen.writeUInt16LE(0x0800, 8);
  cen.writeUInt16LE(store ? 0 : 8, 10);
  cen.writeUInt16LE(DOS_TIME, 12);
  cen.writeUInt16LE(DOS_DATE, 14);
  cen.writeUInt32LE(crc, 16);
  cen.writeUInt32LE(body.length, 20);
  cen.writeUInt32LE(data.length, 24);
  cen.writeUInt16LE(nameBuf.length, 28);
  cen.writeUInt32LE((0o100644 << 16) >>> 0, 38); // a regular file
  cen.writeUInt32LE(offset, 42);
  centrals.push(cen, nameBuf);
  offset += head.length + nameBuf.length + body.length;
}
const cenSize = centrals.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.size, 8);
end.writeUInt16LE(files.size, 10);
end.writeUInt32LE(cenSize, 12);
end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...locals, ...centrals, end]);
if (zip.length > LIMITS.zipMB * 1024 * 1024) stop(`Not packed: the zip is ${(zip.length / 1024 / 1024).toFixed(1)} MB, and a package may be up to ${LIMITS.zipMB} MB`);
const out = resolve(outArg || `${manifest.id}-${manifest.version}.zip`);
writeFileSync(out, zip);
console.log(`${basename(out)}: ${files.size} files, ${(zip.length / 1024).toFixed(1)} KB`);
