// Data that is kept in the text of a code block: a line for each, "goal: 8". Every other line there is the person's own, and stays as it is.

/** Whether a value is a thing with fields, and not a list, a date or nothing. */
export const isPlain = (v) => !!v && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));

const LINE = /^([\p{L}_$][\p{L}\p{N}_$]*)\s*:\s?(.*)$/u;
/** What a line says, as a value of this kind. */
export function readValue(text, kind) {
  const value = text.trim();
  if (kind === 'number') return Number.isFinite(+value) ? +value : 0;
  if (kind === 'yesno') return /^(yes|true|1)$/i.test(value);
  const isList = kind === 'list' || kind === 'records';
  if (!isList && !/^"(?:[^"\\]|\\.)*"$/.test(value)) return value;
  let read;
  try {
    read = JSON.parse(value);
  } catch {
    read = kind === 'list' ? value.split(',').map((v) => v.trim()).filter(Boolean) : value;
  }
  // (People write "week: 5", too.)
  if (kind === 'list' && !Array.isArray(read)) return read == null ? [] : [read];
  return kind === 'records' ? (Array.isArray(read) ? read.filter(isPlain) : isPlain(read) ? [read] : []) : read;
}
/** A value as what stands after the colon. */
export function writeValue(value, kind) {
  if (kind === 'yesno') return value ? 'yes' : 'no';
  if (value && typeof value === 'object') return JSON.stringify(value);
  const text = String(value ?? '').replace(/\p{Surrogate}/gu, '\ufffd'); // (half an emoji: no note can be saved with one)
  return /[\n\r]|^\s|\s$|^"/.test(text) ? JSON.stringify(text) : text;
}
/** The fields in the text of a block: { goal: 8 }. */
export function readBlock(code, all) {
  const found = { __proto__: null };
  for (const line of String(code ?? '').split('\n')) {
    const [, name, text] = LINE.exec(line) || [];
    if (name && Object.hasOwn(all, name) && !(name in found)) found[name] = readValue(text, all[name].kind);
  }
  return { ...found };
}
/** The text with these fields in it, and every other line as it was. */
export function writeBlock(code, now, all) {
  const left = new Map(Object.entries(now));
  const lines = String(code ?? '').split('\n').map((line) => {
    const [, name] = LINE.exec(line) || [];
    if (!left.has(name)) return line;
    const value = left.get(name);
    left.delete(name);
    return `${name}: ${writeValue(value, all[name].kind)}`;
  });
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  return [...lines, ...[...left].map(([name, value]) => `${name}: ${writeValue(value, all[name].kind)}`)].join('\n');
}
