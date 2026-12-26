import { sides } from './marks';

// Which characters of a text need a backslash, so that they stay text. As few as possible: 3*4, $5, a_b, [x] and
// #tag mean nothing to a reader of Markdown on their own, and a backslash there shows up in cards, in search and in
// other apps. A sign that only counts in pairs is left alone when there is nothing in the line to pair it with.

const AFTER_ESCAPE = /[!-/:-@[-`{-~]/;
const OTHER = '\ufffc'; // what isn't text in a line: a mark, a link, a picture, code
const NEAR = /[*_~\ufffc]/;

// The start of a line that would be read as something else: a heading, a quote, a list, a rule...
const LINE = [
  /^(?=#{1,6}(?:[ \t\n]|$))/,
  /^(?=>)/,
  /^(?=[-+*](?:[ \t\n]|$))/,
  /^\d{1,9}(?=[.)](?:[ \t\n]|$))/,
  /^(?=`{3}|~{3})/,
  /^(?=([-*_])[ \t]*(?:\1[ \t]*){2,}(?:\n|$))/,
  /^(?=<[!?/a-z])/i,
  /^(?=\[(?:[^\]\\]|\\.)*\]:)/s,
];
const UNDER = /^(?=(?:=+|[-|: \t]*-[-|: \t]*)(?:\n|$))/; // what makes a heading or a table of the line above it
const BOX = /^(?=\[[ xX]\](?:[ \t\n]|$))/;

/** What the characters of a line depend on (its tree, see nest): all its text in one, and the signs of its marks. */
export class Line {
  constructor(tree, refs) {
    this.all = '';
    this.refs = refs;
    this.signs = {};
    this.marks = new Set();
    this.parts = [];
    this.walk(tree);
  }

  walk(nodes) {
    for (const n of nodes) {
      if (n.children) {
        this.marks.add(n.mark.type.name);
        this.parts.push(n.mark.attrs);
        this.all += OTHER;
        this.walk(n.children);
        this.all += OTHER;
      } else {
        n.at = this.all.length;
        this.all += n.br ? '\n' : (n.text ?? OTHER);
        if (n.node) this.parts.push(n.node);
      }
    }
  }

  // Marks and code in this line that are written with `sign`.
  used(sign) {
    const code = { $: 'inlineMath', '`': 'inlineCode' }[sign];
    if (code) return this.hidden.includes(sign) || this.parts.some((p) => p.type === code);
    return { '*': ['bold', 'italic'], _: ['italic'], '~': ['strike'] }[sign].some((m) => this.marks.has(m));
  }

  // Text in it that isn't on the screen: addresses, formulas, raw Markdown.
  get hidden() {
    return (this.hid ??= JSON.stringify(this.parts));
  }

  // The places of a sign that counts in pairs where it needs a backslash.
  pairs(sign) {
    if (this.signs[sign]) return this.signs[sign];
    const { all } = this;
    const runs = [];
    for (let i = all.indexOf(sign); i >= 0; i = all.indexOf(sign, i)) {
      const start = i;
      while (all[i] === sign) i++;
      const [before, after] = [all[start - 1], all[i]];
      // Next to a mark, a link or another sign of this kind either side may count.
      const side = sign === '`' || NEAR.test(before + after) ? { open: true, close: true } : sign === '$' ? money(before, after) : sides(charBefore(all, start), after && all.slice(i, i + 2), sign);
      runs.push({ start, end: i, ...side });
    }
    const size = (r) => r.end - r.start;
    const pair = (a, b) => a.open && b.close && ((sign !== '$' && sign !== '`') || size(a) === size(b));
    // Only the next $ can end a formula, any later * can end italics.
    const near = sign === '$' ? (i) => runs.slice(i + 1, i + 2) : (i) => runs.slice(i + 1);
    const some = this.used(sign) || (sign === '$' && runs.some((r) => size(r) > 1)) || runs.some((r, i) => near(i).some((x) => pair(r, x)));
    const places = new Set();
    if (some) for (const r of runs) if (r.open || r.close || sign === '$') for (let i = r.start; i < r.end; i++) places.add(i);
    return (this.signs[sign] = places);
  }

  get brackets() {
    return (this.linky ??= this.refs || /\][([]/.test(this.all));
  }
}

const charBefore = (s, i) => (i ? s.slice(Math.max(0, i - 2), i).match(/[\ud800-\udbff][\udc00-\udfff]$|[^]$/)[0] : '');
const money = (before, after) => ({ open: !/^[ \n]?$/.test(after || ''), close: !/^[ \n]?$/.test(before || '') && !/\d/.test(after || '') });

/**
 * A text with the backslashes it needs. `before` and `after`: the Markdown around it (as far as it is known).
 * `where`: { line, at } (see Line), and whether it is in a link's text (label), a table cell, a heading or starts a list item.
 */
export function escapeText(value, before, after, { line, at = 0, label, cell, heading, item }) {
  if (!/[\\`*_~$[\]<&!|#\-+=>:.)(]/.test(value)) return value;
  line ||= new Line([{ text: value }], true);
  const { all } = line;
  const starts = new Set();
  const lineStart = (i) => {
    const rest = all.slice(i);
    for (const re of [...(item ? [BOX] : []), ...LINE, ...(i ? [UNDER] : [])]) {
      const m = re.exec(rest);
      if (!m) continue;
      let k = i + m[0].length;
      do starts.add(k++);
      while (/[`~*_]/.test(all[k]) && all[k] === all[k - 1]); // all of a run: \``` still leaves two that count
      return;
    }
  };
  if (!cell && !heading) {
    if (/\n$/.test(before)) lineStart(at);
    for (let i = value.indexOf('\n'); i >= 0; i = value.indexOf('\n', i + 1)) lineStart(at + i + 1);
  }
  const needs = (c, i) => {
    const p = at + i;
    const next = value[i + 1] ?? after[0] ?? '';
    if (c === '\\') return all[p + 1] === '\n' || AFTER_ESCAPE.test(next);
    if (starts.has(p)) return true;
    switch (c) {
      case '*':
      case '_':
      case '~':
      case '$':
      case '`':
        return line.pairs(c).has(p);
      case '[':
        return label || line.brackets || (i === value.length - 1 && next === '[');
      case ']':
        return label;
      case '(':
      case ':':
        return !i && before.endsWith(']');
      case '!':
        return i === value.length - 1 && next === '[';
      case '<':
        return /^<[!?/a-z]/i.test(all.slice(p, p + 2)) && all.includes('>', p);
      case '&':
        return /^&(?:#x?[\da-f]+|[a-z][a-z\d]*);/i.test(all.slice(p, p + 40));
      case '|':
        return cell;
      case '#':
        return heading && /(?:^|\s)$/.test(all.slice(0, p)) && /^#+\s*$/.test(all.slice(p));
      default:
        return false;
    }
  };
  let out = '';
  for (let i = 0; i < value.length; i++) out += needs(value[i], i) ? `\\${value[i]}` : value[i];
  return out;
}
