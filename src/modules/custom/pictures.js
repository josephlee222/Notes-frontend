// Pictures that go from a module to the person, and packages: what they are is read from their first bytes, not from what the module says.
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

const MAX_PACKAGE = 10 * 1024 * 1024; // as the server has it
/** Whether this is a zip that could be a module package: a Blob of up to 10 MB with something in it. (The server reads it.) */
export async function isPackage(file) {
  if (!(file instanceof Blob) || !file.size || file.size > MAX_PACKAGE) return false;
  return starts(new Uint8Array(await file.slice(0, 4).arrayBuffer()), 0, 'PK\x03\x04');
}

/** A name for it like kanban-1.3.0.zip, of letters of any language, digits, dots and dashes. */
export function packageName(name) {
  const plain = (typeof name === 'string' ? name : '')
    .replace(/\.zip\s*$/i, '')
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-')
    .replace(/^[.-]+/, '');
  return `${[...plain].slice(0, 76).join('').replace(/[.-]+$/, '') || 'module'}.zip`;
}

/** A name for a picture that any system takes, with the ending of what it is. */
export function fileName(name, type) {
  const plain = (typeof name === 'string' ? name : '')
    .replace(/[\\/:*?"<>|\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu, ' ') // (the last ones turn the reading direction around)
    .replace(/\.(png|jpe?g|webp|gif)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.]+|[\s.]+$/g, '');
  return `${[...plain].slice(0, 80).join('').trim() || 'picture'}.${KINDS.find(([t]) => t === type)[1]}`;
}

const AT_ONCE = 2; // on a slow line, more only make each other late
const LONG = 90_000; // one that takes longer no longer keeps the others waiting: its connection may have gone quiet
let going = 0; // all that has no answer yet, whether it was sent or waits
let sending = 0;
const line = [];
const ask = (e) => {
  e.preventDefault();
  e.returnValue = ''; // (older engines need it set)
};
/** Send this, when its turn comes, and ask before the app is closed or reloaded meanwhile: what is on its way would be lost. */
export async function sendInTurn(work) {
  if (!going++) window.addEventListener('beforeunload', ask);
  if (sending < AT_ONCE) sending++;
  else await new Promise((resolve) => line.push(resolve));
  // (Whoever waits takes the place of this one.)
  let next = () => {
    next = () => {};
    if (line.length) line.shift()();
    else sending--;
  };
  const long = setTimeout(() => next(), LONG);
  try {
    return await work();
  } finally {
    clearTimeout(long);
    next();
    if (!--going) window.removeEventListener('beforeunload', ask);
  }
}
