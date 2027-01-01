// Zips, written and read without any library: pack.mjs packs with this, and so does the module maker in the browser.

const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // 1 Jan 2026
const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

let table = null;
/** The check sum of a zip. */
export function crc32(data) {
  table ||= Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function through(data, stream) {
  const writer = stream.writable.getWriter();
  // (What is wrong with it comes out of the other end.)
  writer.write(data).catch(() => {});
  writer.close().catch(() => {});
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}
/** Pack bytes tightly as a browser does; null in one that can't (Safari before 16.4), and then they go in as they are. */
export const deflate = (data) => (globalThis.CompressionStream ? through(data, new CompressionStream('deflate-raw')).catch(() => null) : null);
/** Unpack bytes that should come to this many. Null when it is another number: it stops at the first one too many, so that a small zip can't fill the memory. */
async function inflate(data, size) {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  writer.write(data).catch(() => {});
  writer.close().catch(() => {});
  const reader = stream.readable.getReader();
  const all = new Uint8Array(size);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return at === size ? all : null;
    if (at + value.length > size) {
      reader.cancel().catch(() => {});
      return null;
    }
    all.set(value, at);
    at += value.length;
  }
}

function record(size, ...fields) {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  for (const [at, length, value] of fields) if (length === 4) view.setUint32(at, value, true);
  else view.setUint16(at, value, true);
  return bytes;
}

/**
 * The files as a zip (Uint8Array), in the order given: await makeZip(new Map([['module.json', bytes]])). The same files always give the same zip.
 * pack(bytes): how they are made smaller, raw deflate.
 */
export async function makeZip(files, pack = deflate) {
  const names = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [path, data] of files) {
    const name = names.encode(path);
    const packed = await pack(data);
    const store = !packed || packed.length >= data.length;
    const body = store ? data : packed;
    // (0x0800: names in UTF-8.)
    const about = [[0x0800, 2], [store ? 0 : 8, 2], [DOS_TIME, 2], [DOS_DATE, 2], [crc32(data), 4], [body.length, 4], [data.length, 4], [name.length, 2]];
    const from = (start) => {
      let at = start;
      return about.map(([value, length]) => [(at += length) - length, length, value]);
    };
    locals.push(record(30, [0, 4, LOCAL], [4, 2, 20], ...from(6)), name, body);
    // (Made by Unix, and a regular file that all may read.)
    centrals.push(record(46, [0, 4, CENTRAL], [4, 2, 0x0314], [6, 2, 20], ...from(8), [38, 4, (0o100644 << 16) >>> 0], [42, 4, offset]), name);
    offset += 30 + name.length + body.length;
  }
  const size = centrals.reduce((n, part) => n + part.length, 0);
  const all = [...locals, ...centrals, record(22, [0, 4, END], [8, 2, files.size], [10, 2, files.size], [12, 4, size], [16, 4, offset])];
  const zip = new Uint8Array(all.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of all) {
    zip.set(part, at);
    at += part.length;
  }
  return zip;
}

/**
 * What is in a zip: Map of path -> bytes, without folders. Throws when it isn't one, something in it is damaged, or it is more than `limit` bytes
 * unpacked (what its list says, and what comes out) or `most` files.
 */
export async function readZip(data, { limit = 25 * 1024 * 1024, most = 2000 } = {}) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const wrong = () => new Error("This isn't a zip that can be read");
  let end = data.length - 22;
  while (end >= 0 && end > data.length - 22 - 65_536 && view.getUint32(end, true) !== END) end--;
  if (end < 0 || view.getUint32(end, true) !== END) throw wrong();
  const files = new Map();
  let at = view.getUint32(end + 16, true);
  let total = 0;
  try {
    const count = view.getUint16(end + 10, true);
    if (count > most) throw new Error('There are too many files in this zip');
    for (let n = count; n > 0; n--) {
      if (view.getUint32(at, true) !== CENTRAL) throw wrong();
      const sum = view.getUint32(at + 16, true);
      const [method, packedSize, size, nameLength, extra, comment, start] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true), view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
      const path = new TextDecoder().decode(data.subarray(at + 46, at + 46 + nameLength));
      at += 46 + nameLength + extra + comment;
      total += size;
      if (total > limit) throw new Error('There is too much in this zip');
      if (path.endsWith('/')) continue;
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      const body = data.subarray(from, from + packedSize);
      if (method !== 0 && method !== 8) throw wrong();
      const bytes = method ? await inflate(body, size).catch(() => null) : body.slice();
      if (bytes?.length !== size || crc32(bytes) !== sum) throw wrong();
      files.set(path, bytes);
    }
  } catch (e) {
    throw e instanceof RangeError ? wrong() : e;
  }
  return files;
}
