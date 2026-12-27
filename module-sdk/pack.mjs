#!/usr/bin/env node
// Pack a module folder into the zip an admin installs (Admin › Features › Install module).
//   node module-sdk/pack.mjs module-sdk/examples/kanban            -> kanban-<version>.zip in the current folder
//   node module-sdk/pack.mjs <folder> <out.zip>
// The newest notes-sdk.js is put in the package (next to module.json), so pages import './notes-sdk.js'.
// No dependencies: a small zip writer on node:zlib.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
import process from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const [dir, outArg] = process.argv.slice(2);
if (!dir) {
  console.error('Usage: node module-sdk/pack.mjs <module folder> [out.zip]');
  process.exit(1);
}
const root = resolve(dir);
const manifest = JSON.parse(readFileSync(join(root, 'module.json'), 'utf8'));
for (const key of ['id', 'name', 'version', 'hostApi']) {
  if (manifest[key] == null) throw new Error(`module.json needs "${key}"`);
}

const SKIP = new Set(['.DS_Store', 'node_modules', '.git']);
const files = new Map();
(function walk(d) {
  for (const name of readdirSync(d).sort()) {
    if (SKIP.has(name) || name.endsWith('.zip') || name.endsWith('.test.js')) continue;
    const p = join(d, name);
    if (statSync(p).isDirectory()) walk(p);
    else files.set(relative(root, p).split(sep).join('/'), readFileSync(p));
  }
})(root);
files.set('notes-sdk.js', readFileSync(join(here, 'notes-sdk.js')));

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
const out = resolve(outArg || `${manifest.id}-${manifest.version}.zip`);
writeFileSync(out, Buffer.concat([...locals, ...centrals, end]));
console.log(`${basename(out)}: ${files.size} files, ${(statSync(out).size / 1024).toFixed(1)} KB`);
