// The settings of a note at the top of its file, between two lines of ---. The app writes a few it knows, one a line. Files
// from other apps can have any others in YAML, of which this reads what notes use: texts, dates, yes and no, and lists.

const q = (v) => JSON.stringify(v); // (as YAML writes it too)

/** Front matter with these settings, without those that are null. */
export const writeFrontMatter = (fields) =>
  `---\n${Object.entries(fields)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.map(q).join(', ')}]` : typeof v === 'string' ? q(v) : v}\n`)
    .join('')}---\n`;

const BLOCK = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)??---[ \t]*(?:\r?\n|$)/;
const KEY = /^("[^"\n]+"|'[^'\n]+'|[^\s#:"'[\]{}&*!|>%@`,-][^:\n]*?)[ \t]*:(?=[ \t]|$)/;

/** { keys: [{ key, value, lines }], body } of a text that starts with front matter, else null. value: a text, a list of
 *  texts, null when there is none, or undefined when it is something else. lines: as they are in the file. */
export function readFrontMatter(text) {
  const m = BLOCK.exec(text);
  if (!m?.[1]) return null;
  const keys = [];
  for (const line of m[1].split(/\r?\n/)) {
    const [head, name] = KEY.exec(line) || [];
    if (head) keys.push({ key: name.replace(/^(["'])(.*)\1$/, '$2'), rest: line.slice(head.length), lines: [line] });
    // What belongs to the key above it: indented, a list, a comment or nothing.
    else if (keys.length && /^(\s|- |-$|#|\]|\}|$)/.test(line)) keys.at(-1).lines.push(line);
    else if (/^\s*#/.test(line)) keys.push({ key: '', rest: '', lines: [line] });
    else if (line.trim()) return null; // a line across the page with a text under it
  }
  if (!keys.length) return null;
  return { keys: keys.map(({ key, rest, lines }) => ({ key, value: valueOf(rest.trim(), lines.slice(1)), lines })), body: text.slice(m[0].length) };
}

const ESCAPES = { n: '\n', t: '\t', r: '\r', 0: '\0', a: '\x07', b: '\b', e: '\x1b', f: '\f', v: '\v', _: '\xa0', N: '\x85', L: '\u2028', P: '\u2029' };
const unescape = (s) => s.replace(/\\(?:x([\da-f]{2})|u([\da-f]{4})|U([\da-f]{8})|(.))/gi, (_, x, u, U, c) => (c ? (ESCAPES[c] ?? c) : String.fromCodePoint(Math.min(parseInt(x || u || U, 16), 0x10ffff))));
const fold = (s) => s.replace(/[ \t]*\n[ \t]*/g, ' '); // a text over several lines is one line

const QUOTED = /^(?:"((?:[^"\\]|\\[\s\S])*)"|'((?:[^']|'')*)')(?:\s+#.*)?$/;
function scalar(text) {
  const m = QUOTED.exec(text);
  if (m) return m[1] != null ? unescape(fold(m[1].replace(/\\\n[ \t]*/g, ''))) : fold(m[2]).replaceAll("''", "'");
  // (A comment, unless it's all there is: people write "tags: #travel".)
  const plain = fold(text[0] === '#' ? text : text.replace(/\s#.*$/gm, '')).trim();
  return /^(~|null)?$/i.test(plain) ? null : plain;
}
export const isYes = (v) => /^(true|yes)$/i.test(v);
export const isNo = (v) => /^(false|no)$/i.test(v);

const STRINGS = /"(?:[^"\\]|\\[\s\S])*"|'(?:[^']|'')*'/g;
const ITEM = new RegExp(`${STRINGS.source}|[^,\\s](?:[^,]*[^,\\s])?`, 'g');
function valueOf(first, more) {
  const under = more.filter((l) => !/^\s*(#|$)/.test(l));
  if (/^[|>][+-]?\d*$/.test(first)) {
    const indent = /^\s*/.exec(under[0] || '')[0].length;
    const lines = more.map((l) => l.slice(indent));
    return (first[0] === '|' ? lines.join('\n') : lines.join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1 ')).trimEnd();
  }
  const whole = [first, ...more].join('\n').trim();
  if (first[0] === '[' || (!first && whole[0] === '[')) {
    const list = /^\[([\s\S]*)\](?:\s+#.*)?$/.exec(whole)?.[1];
    if (list == null || /[[{]/.test(list.replace(STRINGS, ''))) return undefined; // lists in it, or [[a link]]
    return (list.match(ITEM) || []).map(scalar).filter((v) => v != null);
  }
  if (/^[{&*!]/.test(first)) return undefined;
  if (!first && under.length) {
    if (under.every((l) => /^\s*-(\s|$)/.test(l))) {
      const items = under.map((l) => l.replace(/^\s*-\s*/, '').trim());
      return items.some((i) => KEY.test(i)) ? undefined : items.map(scalar).filter((v) => v != null);
    }
    if (under.some((l) => KEY.test(l.trim()) || /^\s*-\s/.test(l))) return undefined;
  }
  return scalar(whole);
}
