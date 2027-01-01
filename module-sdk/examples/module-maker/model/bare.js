// A picture without what cameras and programs write into it beside what one sees: where it was taken and when, with which phone, by whom. That is cut out of the file, so the picture stays
// exactly as it is, and what moves in it goes on moving.
import { crc32 } from '../../../zip.mjs';

const word = (bytes, at, length = 4) => String.fromCharCode(...bytes.subarray(at, at + length));
const viewOf = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const together = (pieces) => {
  const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
};

/** Which way up a photo is, 1 to 8, as it stands among the rest of that: in TIFF, [what, kind, how many, value] for each thing. */
function turnOf(tiff) {
  try {
    const view = viewOf(tiff);
    const little = word(tiff, 0, 2) === 'II';
    const list = view.getUint32(4, little);
    for (let n = view.getUint16(list, little), at = list + 2; n > 0; n--, at += 12) if (view.getUint16(at, little) === 0x112) return view.getUint16(at + 8, little);
  } catch {
    // (It ends too early.)
  }
  return 1;
}
const letters = (text) => [...text].map((c) => c.charCodeAt(0));
/** Only that: without it the photo would lie on its side. */
const onlyTurn = (way) => [...letters('MM\0*'), 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, way, 0, 0, 0, 0, 0, 0];
const turnedJpeg = (way) => new Uint8Array([0xff, 0xe1, 0, 34, ...letters('Exif\0\0'), ...onlyTurn(way)]);
function turnedPng(way) {
  const named = [...letters('eXIf'), ...onlyTurn(way)];
  const piece = new Uint8Array([0, 0, 0, named.length - 4, ...named, 0, 0, 0, 0]);
  viewOf(piece).setUint32(4 + named.length, crc32(new Uint8Array(named)));
  return piece;
}
const isTurned = (way) => way > 1 && way < 9;

/** JPEG: pieces that begin with FF and what they are, and are as long as they say. After SOS comes the picture itself, as far as the next FF that means something. */
function jpeg(bytes) {
  const view = viewOf(bytes);
  const kept = [bytes.subarray(0, 2)];
  for (let at = 2; at + 4 <= bytes.length; ) {
    const kind = bytes[at] === 0xff ? bytes[at + 1] : 0xff;
    if (kind === 0xff) {
      at++; // (nothing)
      continue;
    }
    if (kind === 0xd9) break;
    let end = at + 2 + view.getUint16(at + 2);
    if (kind === 0xda) while (end < bytes.length && (bytes[end] !== 0xff || bytes[end + 1] === 0 || (bytes[end + 1] >= 0xd0 && bytes[end + 1] <= 0xd7))) end++;
    const piece = bytes.subarray(at, end);
    // (APP0 and APP14 say how its colours are to be read, and so does APP2 when it is a profile.)
    const isMore = (kind >= 0xe1 && kind <= 0xef && kind !== 0xee && !(kind === 0xe2 && word(piece, 4, 11) === 'ICC_PROFILE')) || kind === 0xfe;
    const way = kind === 0xe1 && word(piece, 4) === 'Exif' ? turnOf(piece.subarray(10)) : 1;
    if (!isMore) kept.push(piece);
    else if (isTurned(way)) kept.push(turnedJpeg(way));
    at = end;
  }
  // (What comes after its end is another, larger picture with some phones.)
  return [...kept, new Uint8Array([0xff, 0xd9])];
}

/** PNG: pieces of length, name, what is in it, and a sum. */
function png(bytes) {
  const view = viewOf(bytes);
  const kept = [bytes.subarray(0, 8)];
  for (let at = 8; at + 12 <= bytes.length; ) {
    const [name, end] = [word(bytes, at + 4), at + 12 + view.getUint32(at)];
    const way = name === 'eXIf' ? turnOf(bytes.subarray(at + 8, end - 4)) : 1;
    if (!['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'].includes(name)) kept.push(bytes.subarray(at, end));
    else if (isTurned(way)) kept.push(turnedPng(way));
    if (name === 'IEND') break;
    at = end;
  }
  return kept;
}

/** WebP: pieces of name, length, and what is in it. The first one says which others there are. */
function webp(bytes) {
  const view = viewOf(bytes);
  const kept = [];
  for (let at = 12; at + 8 <= bytes.length; ) {
    const [name, length] = [word(bytes, at), view.getUint32(at + 4, true)];
    const piece = bytes.slice(at, at + 8 + length + (length % 2));
    if (name === 'VP8X') piece[8] &= ~0b1100;
    if (!['EXIF', 'XMP '].includes(name)) kept.push(piece);
    at += 8 + length + (length % 2);
  }
  const head = bytes.slice(0, 12);
  viewOf(head).setUint32(4, 4 + kept.reduce((sum, piece) => sum + piece.length, 0), true);
  return [head, ...kept];
}

const isSame = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);
/** bytes: of a file of any kind. Gives the same ones when there is nothing of that in it. */
export function bare(bytes) {
  const clean = word(bytes, 0, 3) === '\xff\xd8\xff' ? jpeg : word(bytes, 0, 8) === '\x89PNG\r\n\x1a\n' ? png : word(bytes, 0) === 'RIFF' && word(bytes, 8) === 'WEBP' ? webp : null;
  const now = clean ? together(clean(bytes)) : bytes;
  return isSame(now, bytes) ? bytes : now;
}
