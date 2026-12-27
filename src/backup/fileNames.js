// Names of files in an export: ones that Windows, macOS, Linux and phones can all store next to each other.

// Names that mean a device on Windows, with any ending.
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)(?=\.|$)/i;
const FORBIDDEN = /[\\/:*?"<>|\p{Cc}\p{Zl}\p{Zp}\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu;
const MAX = 80; // characters
const BYTES = 230; // of them in UTF-8, where some take four: systems have room for 255, with a number and the ending
const bytes = (chars) => new TextEncoder().encode(chars.join('')).length;

/** A name without what file systems don't take, or '' when nothing is left. */
export function safeName(text) {
  const chars = [...String(text || '').normalize('NFC').replace(FORBIDDEN, ' ')].slice(0, MAX);
  while (bytes(chars) > BYTES) chars.pop();
  // (A dot at the start would hide the file, and Windows drops dots and spaces at the end.)
  return chars.join('').replace(/^[\s.]+|[\s.]+$/g, '').replace(/\s+/g, ' ').replace(DEVICE, '$1_');
}

/** Hands out names that differ, also for systems to which "Groceries" and "groceries" are one: name(folder, base, end).
 *  not(path): whether it may not be this one, in lower case. */
export function uniqueNames(not = () => false) {
  const used = new Set();
  return (folder, base, end) => {
    for (let i = 1; ; i++) {
      const path = `${folder}${i > 1 ? `${base} (${i})` : base}${end}`;
      const key = path.toUpperCase().toLowerCase();
      if (used.has(key) || not(key)) continue;
      used.add(key);
      return path;
    }
  };
}

/** The base and the ending of a file's name: "My plan", ".pdf". */
export function splitName(name) {
  const [, base, end] = /^(.*?)(\.[^.\s/]{1,10})?$/s.exec(name);
  return [base, end || ''];
}
export const baseName = (path) => path.slice(path.lastIndexOf('/') + 1);
