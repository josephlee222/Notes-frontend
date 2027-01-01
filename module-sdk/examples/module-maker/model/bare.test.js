import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bare } from './bare.js';

const bytes = (...pieces) => Uint8Array.from(pieces.flatMap((piece) => typeof piece === 'string' ? [...piece].map((c) => c.charCodeAt(0)) : [...piece]));
const text = (all) => String.fromCharCode(...all);
const same = (all) => bare(all) === all;

describe('a JPEG', () => {
  const piece = (kind, ...inside) => [0xff, kind, ...bytes([0, bytes(...inside).length + 2], ...inside)];
  const [START, END] = [[0xff, 0xd8], [0xff, 0xd9]];
  const LOOK = piece(0xe0, 'JFIF\0');
  const PROFILE = piece(0xe2, 'ICC_PROFILE\0');
  const PICTURE = [...piece(0xda, 'abc'), ...bytes('cat'), 0xff, 0, 0xff, 0xd3, 1, 2];
  /** As a camera writes it: which way up it is, and where. */
  const exif = (way, little) => {
    const [two, four] = [(n) => (little ? [n, 0] : [0, n]), (n) => (little ? [n, 0, 0, 0] : [0, 0, 0, n])];
    return piece(0xe1, 'Exif\0\0', little ? 'II' : 'MM', two(42), four(8), two(2), two(16), two(2), four(4), 'Cam\0', [...(little ? [0x12, 1] : [1, 0x12]), ...two(3), ...four(1), ...two(way), 0, 0], four(0), '35N 135E');
  };

  it('stays as it is when there is nothing of that in it', () => expect(same(bytes(START, LOOK, PROFILE, PICTURE, END))).toBe(true));
  it('loses where it was taken, with what, and what comes after its end', () => {
    const made = bare(bytes(START, LOOK, exif(1), piece(0xe1, 'http://ns.adobe.com/xap'), PROFILE, piece(0xe2, 'MPF\0'), piece(0xed, 'Photoshop'), piece(0xfe, 'by Tom'), PICTURE, END, START, exif(1), END));
    expect(made).toEqual(bytes(START, LOOK, PROFILE, PICTURE, END));
  });
  it('keeps which way up it is', () => {
    for (const little of [true, false]) {
      const made = bare(bytes(START, exif(6, little), PICTURE, END));
      expect(text(made)).not.toMatch(/Cam|135E/);
      expect(made).toEqual(bare(bytes(START, exif(6), PICTURE, END)));
      expect(made).not.toEqual(bytes(START, PICTURE, END));
      expect(same(made)).toBe(true);
    }
  });
});
it('a PNG keeps what moves in it, and loses what is written in it', () => {
  const piece = (name, inside) => bytes([0, 0, 0, inside.length], name, inside, 'sum!');
  const all = (...pieces) => bytes([0x89], 'PNG\r\n\x1a\n', piece('IHDR', 'size'), ...pieces, piece('IDAT', 'cat'), piece('IEND', ''));
  expect(bare(all(piece('tEXt', 'Author Tom'), piece('acTL', 'moves'), piece('eXIf', '35N'), piece('iTXt', 'xmp'), piece('tIME', '2027')))).toEqual(all(piece('acTL', 'moves')));
  expect(same(all(piece('acTL', 'moves')))).toBe(true);
});
it('a PNG keeps which way up it is, as some phones write it', () => {
  const piece = (name, ...inside) => bytes([0, 0, 0, bytes(...inside).length], name, ...inside, 'sum!');
  const all = (...pieces) => bytes([0x89], 'PNG\r\n\x1a\n', piece('IHDR', 'size'), ...pieces, piece('IDAT', 'cat'), piece('IEND', ''));
  const exif = (way) => piece('eXIf', 'MM\0*', [0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, way, 0, 0], '\0\0\0\0', '35N 135E');
  const made = bare(all(exif(6)));
  expect(text(made)).not.toContain('135E');
  const only = bytes('eXIf', 'MM\0*', [0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0], '\0\0\0\0');
  const sum = crc32(only);
  expect(made).toEqual(all([0, 0, 0, 26], only, [sum >>> 24, (sum >>> 16) & 255, (sum >>> 8) & 255, sum & 255]));
  expect(same(made)).toBe(true);
  for (const way of [1, 0, 9]) expect(bare(all(exif(way)))).toEqual(all());
});
it('a WebP, too, and says so', () => {
  const piece = (name, inside) => bytes(name, [inside.length, 0, 0, 0], inside, inside.length % 2 ? '\0' : '');
  const all = (...pieces) => bytes('RIFF', [4 + bytes(...pieces).length, 0, 0, 0], 'WEBP', ...pieces);
  const said = (flags) => piece('VP8X', String.fromCharCode(flags, 0, 0, 0));
  const moves = all(said(0b10), piece('ANMF', 'cat'));
  expect(bare(all(said(0b1110), piece('ANMF', 'cat'), piece('EXIF', '35N'), piece('XMP ', 'Tom!')))).toEqual(moves);
  expect(same(moves)).toBe(true);
});
it('everything else stays, and what is broken does no harm', () => {
  for (const other of ['GIF89a', '<svg/>', '', 'RIFF', '\x89PNG a logo']) expect(same(bytes(other))).toBe(true);
  for (const start of [[0xff, 0xd8, 0xff], [0xff, 0xd8, 0xff, 0xe1, 0, 0], [0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, ...bytes('Exif\0\0MM\0*\0\0\xff\xff')], bytes([0x89], 'PNG\r\n\x1a\n\xff\xff\xff\xffeXIf'), bytes('RIFF....WEBPEXIF\xff\xff\xff\xff')]) {
    for (let length = 0; length < 30; length++) bare(bytes([...start], Array(length).fill(0xff)));
  }
});
