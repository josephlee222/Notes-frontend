// Zip files, written and read piece by piece. Files that go into one stay Blobs, which browsers can keep on disk, and of
// one that is read only its table of contents and the file being used are in memory. So a phone can export or
// import notes with hundreds of pictures. Texts and pictures are stored as they are: pictures don't get smaller, and
// the texts of all notes together are about as large as one photo.

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const UTF8 = 0x800; // the flag for "this name is in UTF-8"
/** What fits in a zip file that every program can open. */
export const ZIP_MAX = 0xffffffff;

// A record of a zip file: its fields as [bytes, number], smallest byte first.
function record(...fields) {
  const out = new Uint8Array(fields.reduce((n, [size]) => n + size, 0));
  let at = 0;
  for (const [size, value] of fields) for (let i = 0; i < size; i++) out[at++] = value >>> (8 * i);
  return out;
}

// Zip files have dates as people read them, without a time zone, in steps of two seconds.
const dosDate = (d) => ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
const dosTime = (d) => (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
function readDate(date, time) {
  const d = new Date((date >> 9) + 1980, ((date >> 5) & 15) - 1, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2);
  return date >> 9 ? d : null; // 1980: a program that didn't know the date
}

/** A new zip file: await add(name, text or Blob, date) for each file, then blob(). fits(bytes): whether one that
 *  large can still go in. */
export function newZip() {
  const parts = [];
  const list = [];
  let size = 0;
  let listed = 0;
  return {
    fits: (bytes) => size + listed + bytes + 2000 < ZIP_MAX && list.length < 65000,
    async add(name, content, date) {
      const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : new Uint8Array(await content.arrayBuffer());
      const label = new TextEncoder().encode(name);
      // Version 2.0, flags, stored as it is, date, checksum, size in the zip and out of it, length of the name.
      const about = [[2, 20], [2, UTF8], [2, 0], [2, dosTime(date)], [2, dosDate(date)], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, label.length], [2, 0]];
      parts.push(record([4, LOCAL], ...about), label, typeof content === 'string' ? bytes : content);
      list.push(record([4, CENTRAL], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, size]), label);
      size += 30 + label.length + bytes.length;
      listed += 46 + label.length;
    },
    blob() {
      const count = list.length / 2;
      const end = record([4, END], [2, 0], [2, 0], [2, count], [2, count], [4, listed], [4, size], [2, 0]);
      return new Blob([...parts, ...list, end], { type: 'application/zip' });
    },
  };
}

const bytesOf = async (blob) => new DataView(await blob.arrayBuffer());
const long = (view, at) => view.getUint32(at, true) + view.getUint32(at + 4, true) * 2 ** 32;

// Where the table of contents is: { at, size, count, start }; start: what stands before the zip file itself.
async function contents(file) {
  const tail = await bytesOf(file.slice(Math.max(0, file.size - 65557)));
  const from = file.size - tail.byteLength;
  let i = tail.byteLength - 22;
  // (The comment after it can hold anything, but it ends with the file.)
  while (i >= 0 && (tail.getUint32(i, true) !== END || i + 22 + tail.getUint16(i + 20, true) > tail.byteLength)) i--;
  if (i < 0) throw new Error('Not a zip file');
  // A large one (zip64) has a second record with longer numbers, and before this one where that is.
  if (i >= 20 && tail.getUint32(i - 20, true) === 0x07064b50) {
    const from64 = long(tail, i - 12);
    const big = await bytesOf(file.slice(from64, from64 + 56));
    return { count: long(big, 32), size: long(big, 40), at: long(big, 48), start: 0 };
  }
  const [count, size, at] = [tail.getUint16(i + 10, true), tail.getUint32(i + 12, true), tail.getUint32(i + 16, true)];
  return { at, size, count, start: from + i - size - at };
}

// The extra fields of an entry: id -> its bytes.
function extras(view, at, length) {
  const out = new Map();
  for (const end = at + length; at + 4 <= end; at += 4 + view.getUint16(at + 2, true)) {
    const size = view.getUint16(at + 2, true);
    if (at + 4 + size <= end) out.set(view.getUint16(at, true), new DataView(view.buffer, view.byteOffset + at + 4, size));
  }
  return out;
}

// Reads bytes of a file: read(from, to). A browser takes a millisecond or more to answer, however little it is asked for,
// so small pieces come from a larger one that holds their neighbours too.
const CHUNK = 1 << 20;
function reader(file) {
  let [start, chunk] = [0, null];
  return async (from, to) => {
    if (to - from > CHUNK / 4) return new Uint8Array(await file.slice(from, to).arrayBuffer());
    if (!chunk || from < start || to > start + CHUNK) [start, chunk] = [from, file.slice(from, from + CHUNK).arrayBuffer()];
    const at = from - start;
    return new Uint8Array(await chunk).subarray(at, at + to - from);
  };
}

async function unpack(data) {
  const { readable, writable } = new DecompressionStream('deflate-raw');
  const to = writable.getWriter();
  Promise.all([to.write(data), to.close()]).catch(() => {}); // (told by the reading end)
  return new Uint8Array(await new Response(readable).arrayBuffer());
}

const strict = new TextDecoder('utf-8', { fatal: true });

/** The files in a zip file: [{ name, size, date, bytes() }], with `damaged` when its table of contents breaks off and
 *  there should be more. decodeNames(bytes): the text of names that aren't marked as UTF-8, all of them in one go, a line
 *  each. Reading one rejects when it is damaged, has a password or is packed in a way browsers can't unpack. */
export async function readZip(file, decodeNames) {
  const { at, size, count, start } = await contents(file);
  const view = await bytesOf(file.slice(start + at, start + at + size));
  const raw = new Uint8Array(view.buffer);
  const read = reader(file);
  const entries = [];
  const unmarked = [];
  for (let p = 0; p + 46 <= view.byteLength && view.getUint32(p, true) === CENTRAL; ) {
    const [flags, method, time, date] = [8, 10, 12, 14].map((o) => view.getUint16(p + o, true));
    const [nameLength, extraLength, commentLength] = [28, 30, 32].map((o) => view.getUint16(p + o, true));
    const nameAt = p + 46;
    const label = raw.subarray(nameAt, nameAt + nameLength);
    const sum = view.getUint32(p + 16, true);
    const extra = extras(view, nameAt + nameLength, extraLength);
    // Numbers that didn't fit are in the zip64 field, in this order.
    const wide = extra.get(1);
    let w = 0;
    const number = (o) => {
      const v = view.getUint32(p + o, true);
      if (v !== ZIP_MAX || !wide || w + 8 > wide.byteLength) return v;
      w += 8;
      return long(wide, w - 8);
    };
    const [unpacked, packed, offset] = [number(24), number(20), number(42)];
    const entry = {
      name: '',
      size: unpacked,
      date: readDate(date, time),
      async bytes() {
        if (flags & 1 || (method !== 0 && method !== 8)) throw new Error('Cannot be unpacked');
        const head = await read(start + offset, start + offset + 30);
        const from = start + offset + 30 + head[26] + head[27] * 256 + head[28] + head[29] * 256; // (the name and extra fields)
        const data = await read(from, from + packed);
        const out = method ? await unpack(data) : data;
        if (out.length !== unpacked || crc32(out) !== sum) throw new Error('Damaged');
        return out;
      },
    };
    const inUtf8 = extra.get(0x7075); // a second name, always in UTF-8, after 5 bytes about the first
    if (flags & UTF8) entry.name = new TextDecoder().decode(label);
    else if (inUtf8) entry.name = strict.decode(new Uint8Array(inUtf8.buffer, inUtf8.byteOffset + 5, inUtf8.byteLength - 5));
    else unmarked.push([entry, label]);
    entries.push(entry);
    p = nameAt + nameLength + extraLength + commentLength;
  }
  if (unmarked.length) {
    const lines = new Uint8Array(unmarked.reduce((n, [, label]) => n + label.length + 1, 0)).fill(10); // 10: a new line
    let end = 0;
    for (const [, label] of unmarked) {
      lines.set(label, end);
      end += label.length + 1;
    }
    const names = decodeNames(lines).split('\n');
    unmarked.forEach(([entry], i) => (entry.name = names[i]));
  }
  const files = entries.filter((e) => !/[\\/]$/.test(e.name));
  // Paths from its own top: not C:\, / or ../
  for (const e of files) e.name = e.name.split(/[\\/]/).filter((step) => !/^(\.{0,2}|[a-z]:)$/i.test(step)).join('/');
  return Object.assign(files, { damaged: entries.length < count });
}
