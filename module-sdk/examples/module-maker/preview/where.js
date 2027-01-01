// Where in the module's files something happened, from what browsers write in the stack of an error. The scripts run from blob: addresses and carry the name of their file
// (//# sourceURL=main.js), which Chromium and WebKit put there; Firefox may put the blob's address.
const AT = /((?:blob:[^\s()@]*?\/)?[\p{L}\p{N}_$.\-/]+?)(?:\?[^\s():]*)?:(\d+)(?::(\d+))?\)?\s*$/u;

/**
 * { file, line, column? } of the first line of the stack that is in one of these files, or null. files: { address: 'main.js' }, by the blob's address; own: files that aren't the
 * person's, such as kit.js: what fails in there was asked for by the first line under it that isn't.
 */
export function whereIn(stack, files, own = []) {
  const names = new Set(Object.values(files));
  for (const row of String(stack || '').split('\n')) {
    const [, address, line, column] = AT.exec(row.trim()) || [];
    if (!address) continue;
    const file = files[address] || (names.has(address) ? address : names.has(address.split('/').pop()) ? address.split('/').pop() : null);
    if (file && !own.includes(file)) return { file, line: +line, ...(column && { column: +column }) };
  }
  return null;
}
/** The names of files in the place of their blobs' addresses. */
export const named = (text, files) => String(text).replace(/blob:[^\s'"()]+?(?=[\s'"()]|:\d|$)/g, (address) => files[address] || address);

// (As Chromium, Firefox and WebKit say that a script has nothing of that name to import. None of them says where that was asked for.)
const NO_EXPORT = /(?:export named:? |Importing binding name |named export )['"]([^'"]+)['"]/;
/** { name, from, at: { file, line } } of the import that made this message, or null. scripts: as prepare() gives them. */
export function wrongImportIn(message, scripts, own = []) {
  const [, name] = NO_EXPORT.exec(message) || [];
  if (!name) return null;
  const found = [];
  for (const { path, parts } of scripts) {
    if (own.includes(path)) continue;
    let line = 1;
    parts.forEach((part, i) => {
      if (typeof part !== 'string') return;
      const names = parts[i + 1] && /\bimport\b[^;]*?\{([^{}]*)\}\s*from\s*['"]?$/.exec(part);
      const at = names ? new RegExp(`(^|[,\\s])${name.replace(/\$/g, '\\$&')}(?![\\p{L}\\p{N}_$])`, 'u').exec(names[1]) : null;
      if (at) found.push({ name, from: parts[i + 1].importOf, at: { file: path, line: line + part.slice(0, names.index + names[0].indexOf('{') + 1 + at.index + at[1].length).split('\n').length - 1 } });
      line += part.split('\n').length - 1;
    });
  }
  // (The same name may be there in another file.)
  return found.find((one) => message.includes(one.from)) || found[0] || null;
}
