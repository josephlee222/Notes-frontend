// Values as JavaScript that reads well, for project.js and words.js in the packages.
const NAME = /^[\p{L}_$][\p{L}\p{Nd}_$]*$/u;
const WIDTH = 120;

export const quote = (text) => `'${JSON.stringify(String(text)).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'").replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}'`;
// (__proto__: is not a field but what the object is made from, unless it stands in brackets.)
export const printKey = (key) => (key === '__proto__' ? "['__proto__']" : NAME.test(key) ? key : quote(key));

/** A value as it is written in code, on one line where it fits. */
export function print(value, indent = '') {
  if (typeof value === 'string') return quote(value);
  if (value == null || typeof value !== 'object') return String(value ?? null);
  const list = Array.isArray(value);
  const parts = list ? value.map((v) => ['', v]) : Object.entries(value).filter(([, v]) => v !== undefined).map(([key, v]) => [`${printKey(key)}: `, v]);
  if (!parts.length) return list ? '[]' : '{}';
  const inner = `${indent}  `;
  const all = parts.map(([key, v]) => key + print(v, inner));
  const line = list ? `[${all.join(', ')}]` : `{ ${all.join(', ')} }`;
  if (line.length + indent.length < WIDTH && !line.includes('\n')) return line;
  return `${list ? '[' : '{'}\n${all.map((one) => `${inner}${one},\n`).join('')}${indent}${list ? ']' : '}'}`;
}
