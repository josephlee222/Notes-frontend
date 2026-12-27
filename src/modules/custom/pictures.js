// Pictures that go from a module to the person: what they are is read from their first bytes, not from what the module says.
const starts = (bytes, at, text) => [...text].every((c, i) => bytes[at + i] === c.charCodeAt(0));
const KINDS = [
  ['image/png', 'png', (b) => starts(b, 0, '\x89PNG')],
  ['image/jpeg', 'jpg', (b) => starts(b, 0, '\xff\xd8\xff')],
  ['image/webp', 'webp', (b) => starts(b, 0, 'RIFF') && starts(b, 8, 'WEBP')],
  ['image/gif', 'gif', (b) => starts(b, 0, 'GIF8')],
];

/** The type of the picture in a Blob, or null when it isn't one. */
export async function pictureType(file) {
  if (!(file instanceof Blob) || !file.size) return null;
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return KINDS.find(([, , is]) => is(bytes))?.[0] || null;
}

/** A name for it that any system takes, with the ending of what it is. */
export function fileName(name, type) {
  const plain = (typeof name === 'string' ? name : '')
    .replace(/[\\/:*?"<>|\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/\.(png|jpe?g|webp|gif)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  return `${[...plain].slice(0, 80).join('').trim() || 'picture'}.${KINDS.find(([t]) => t === type)[1]}`;
}
