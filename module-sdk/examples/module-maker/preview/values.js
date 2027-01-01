// Values as the messages under the preview show them: short, on one line, as one would write them in code. Runs in the frame of the preview.
const LONG = 300; // letters of a line
const ITEMS = 20;
const DEEP = 3;

const quote = (text) => `'${text.replace(/[\\']/g, '\\$&').replace(/\n/g, '\\n')}'`;
const isKey = (key) => /^[\p{L}_$][\p{L}\p{Nd}_$]*$/u.test(key);
const nameOf = (value) => {
  const name = Object.getPrototypeOf(value)?.constructor?.name;
  return name && name !== 'Object' ? `${name} ` : '';
};

/** One value. seen: what it is in already, as things may hold each other. */
function write(value, deep, seen) {
  if (typeof value === 'string') return quote(value.length > LONG ? `${value.slice(0, LONG)}…` : value);
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'function') return `function ${value.name || ''}`.trim();
  if (value === null || typeof value !== 'object') return String(value);
  if (value instanceof Error) return errorText(value);
  if (value instanceof Date) return Number.isNaN(+value) ? 'Invalid Date' : value.toISOString();
  if (value instanceof RegExp) return String(value);
  if (globalThis.Node && value instanceof Node) return nodeText(value);
  if (seen.includes(value)) return '(itself)';
  const inside = [...seen, value];
  const many = (all, one) => [...all.slice(0, ITEMS).map(one), ...(all.length > ITEMS ? ['…'] : [])].join(', ');
  const next = (v) => write(v, deep - 1, inside);
  if (Array.isArray(value)) return deep ? `[${many(value, next)}]` : value.length ? `[… ${value.length}]` : '[]';
  if (value instanceof Map) return `Map(${value.size}) ${deep ? `{${many([...value], ([k, v]) => `${next(k)}: ${next(v)}`)}}` : ''}`.trim();
  if (value instanceof Set) return `Set(${value.size}) ${deep ? `{${many([...value], next)}}` : ''}`.trim();
  const keys = Object.keys(value);
  if (!keys.length) return `${nameOf(value)}{}`;
  return `${nameOf(value)}${deep ? `{ ${many(keys, (key) => `${isKey(key) ? key : quote(key)}: ${next(value[key])}`)} }` : '{…}'}`;
}
function nodeText(node) {
  if (!node.tagName) return node.nodeName;
  const classes = [...(node.classList || [])].map((c) => `.${c}`).join('');
  return `<${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ''}${classes}>`;
}
/** "TypeError: x is not a function"; of a plain Error only what it says. */
export const errorText = (error) => [error.name !== 'Error' && error.name, error.message].filter(Boolean).join(': ') || 'Error';

/** A value, safe from getters that fail. */
export function textOf(value, deep = DEEP) {
  try {
    return write(value, deep, []);
  } catch (e) {
    return `(${e?.message || e})`;
  }
}
const cut = (text, most) => (text.length > most ? `${text.slice(0, most)}…` : text);

/**
 * What console.log() was given: { text, more }. Texts as they are, the rest as in code; %s, %d, %o and %c as browsers have them. more: the same over several lines, when it is
 * an object that isn't all there in text.
 */
export function printed(values) {
  let [first, ...rest] = values;
  if (typeof first === 'string' && /%[sdifoOc]/.test(first)) {
    first = first.replace(/%([sdifoOc%])/g, (all, kind) => {
      if (kind === '%') return '%';
      if (!rest.length) return all;
      const value = rest.shift();
      if (kind === 'c') return '';
      if (kind === 's') return typeof value === 'string' ? value : textOf(value);
      return /[oO]/.test(kind) ? textOf(value) : String(kind === 'f' ? Number.parseFloat(value) : Number.parseInt(value, 10));
    });
  }
  const all = values.length ? [first, ...rest] : [];
  const text = all.map((v) => (typeof v === 'string' ? v : textOf(v))).join(' ');
  const things = all.filter((v) => v && typeof v === 'object' && !(v instanceof Error) && !(globalThis.Node && v instanceof Node));
  let more = '';
  if (things.length && (text.length > 60 || text.includes('…'))) {
    more = all.map((v) => (things.includes(v) ? pretty(v) : typeof v === 'string' ? v : textOf(v))).join('\n');
    if (more === text) more = '';
  }
  return { text: cut(text, 2000), ...(more && { more: cut(more, 8000) }) };
}
function pretty(value) {
  try {
    const seen = new WeakSet();
    return JSON.stringify(value, (_, v) => {
      if (v && typeof v === 'object') {
        if (seen.has(v)) return '(seen above)';
        seen.add(v);
      }
      return typeof v === 'function' || typeof v === 'bigint' ? textOf(v) : v;
    }, 2);
  } catch {
    return textOf(value, 6);
  }
}
