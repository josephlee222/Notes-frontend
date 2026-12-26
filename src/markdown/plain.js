import { t } from '../i18n';

// Markdown as plain text, the way it reads on the page: for cards, search, reminders and every other place that shows
// a bit of a note without its formatting. The server has the same (Notes-backend app/services/plain.py); both run the
// cases in plain.cases.json: change them together.
//
// A line is read once from left to right (TOKENS), as Markdown is: what comes first counts, so a * in code or after a
// backslash is only a star. Every pattern has an end or stops at the next sign of its kind: a note made of thousands
// of "[" can't keep the app busy.

const AUDIO = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const raw = String.raw;
const address = raw`[^()\n]*(?:\([^()\n]*\)[^()\n]*)*`; // may have brackets in it: .../Mercury_(planet)
const picture = raw`!\[(?:\\.|[^\[\]\\]|\[[^\[\]]{0,300}\]){0,500}\]`;
const TOKENS = new RegExp(
  [
    raw`\\(?:(?<escaped>[!-\/:-@\[-\x60{-~])|$)`, // (one at the very end is a line break)
    raw`(?<ticks>\x60{1,3})(?!\x60)(?<code>[^]{0,1000}?[^\x60])\k<ticks>(?!\x60)`,
    // Maths, by the rule of remarkMath.js: $5 and $12 are prices.
    raw`\$\$(?<formula>[^$]{1,1000})\$\$|\$(?<maths>[^\s$]|[^\s$][^$]{0,1000}[^\s$])\$(?![\d$])`,
    raw`(?<picture>${picture})\((?<src>${address})\)`,
    raw`\[\[(?<note>[^\[\]\n|]{1,300})(?:\|(?<shown>[^\[\]\n]{1,300}))?\]\]`,
    raw`\[(?<link>(?:\\.|[^\[\]\\]|${picture}\(${address}\)){0,500})\]\((?<href>${address})\)`,
    raw`<(?<web>[a-z][a-z\d+.\-]{1,31}:[^\s<>]*|[^\s<>@]+@[^\s<>@]+)>|(?<typed>https?:\/\/[^\s<>*~\x60\[\]\\]*[a-z\d\/=])`,
    raw`(?<br><br\s*\/?>)|(?<html><\/?[a-z][^<>]*>|<!--(?:(?!<!--)[^]){0,1000}?-->)`,
    raw`&(?:#x(?<hex>[\da-f]{1,6})|#(?<dec>\d{1,7})|(?<name>[a-z][a-z\d]{1,31}));`,
    raw`(?<marks>\*+|_+|~+)|\x60+|\$+`,
  ].join('|'),
  'giu',
);
const SIGNS = /[\\`*_~$<&[]|\s\s/; // a line with none of them is plain already

const NAMES = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', copy: '©', reg: '®', trade: '™', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', bull: '•', middot: '·', times: '×', divide: '÷', plusmn: '±', deg: '°', euro: '€', pound: '£', yen: '¥', cent: '¢', sect: '§', larr: '←', rarr: '→', check: '✓' };
const letter = (code) => String.fromCodePoint(code && code < 0x110000 && (code < 0xd800 || code > 0xdfff) ? code : 0xfffd);

function read(m, g) {
  if (g.escaped) return g.escaped;
  if (g.code) return /^ .* $/s.test(g.code) ? g.code.slice(1, -1) : g.code;
  if (g.picture) return AUDIO.test(g.src) ? `🎤 ${t('Voice note')} ` : '';
  if (g.link !== undefined) return inlinePlain(g.link);
  if (g.br) return ' ';
  if (g.html || m[0][0] === '\\') return '';
  if (g.hex || g.dec) return letter(parseInt(g.hex || g.dec, g.hex ? 16 : 10));
  return g.formula || g.maths || g.shown || g.note || g.web || NAMES[g.name] || m[0];
}

/** One line (or the text of one heading, item, cell...) without its marks, links, escapes and codes.
    links: say where links lead, for a text that leaves the app. */
export function inlinePlain(s, { links = false } = {}) {
  if (!SIGNS.test(s)) return s.trim();
  let out = '';
  let last = 0;
  const runs = []; // the *, _ and ~ that may be marks
  for (const m of s.matchAll(TOKENS)) {
    out += s.slice(last, m.index);
    last = m.index + m[0].length;
    if (m.groups.marks) runs.push(run(s, m.index, last, out.length));
    const text = read(m, m.groups);
    out += text;
    if (links && m.groups.href && !text.includes(m.groups.href)) out += ` (${m.groups.href.split(/\s/, 1)[0]})`;
  }
  out += s.slice(last);
  return (runs.length ? withoutMarks(out, runs) : out).replace(/\s+/g, ' ').trim();
}

const START = /^(\s*)(?:>\s?)*(?:#{1,6}\s+|((?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?))?/;

/** A whole note as plain text, line by line. Lists keep their signs and tables their bars; code stays as it is. */
export function plainNote(md, opts) {
  let code = false;
  return (md || '')
    .split('\n')
    .map((line) => {
      if (/^\s*(?:>\s?)*(?:```|~~~)/.test(line)) {
        code = !code;
        return '';
      }
      if (code) return line;
      const [start, indent, item = ''] = START.exec(line);
      return indent + item + inlinePlain(line.slice(start.length), opts);
    })
    .join('\n');
}

// ---- which of them are marks ----
// CommonMark's rules, with the ones for Chinese and Japanese (remark-cjk-friendly, see gfm.js): a mark opens before a
// word and closes after one, also right next to 、 or 」 when there are such characters around it.
const WIDE = /[\u1100-\u11ff\u2e80-\u303e\u3041-\ua4c6\ua960-\ua97c\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6b\uff01-\uffee\u{16fe0}-\u{1b2fb}\u{20000}-\u{3fffd}]/u;
const PUNCTUATION = /[\p{P}\p{S}]/u;
const LOOK_BACK = 20; // opening marks to try for a closing one

function beside(char) {
  const space = !char || /\s/.test(char);
  const wide = !space && WIDE.test(char);
  const sign = !space && PUNCTUATION.test(char);
  return { wide, any: space || sign, edge: space || (sign && !wide), hard: sign && !wide };
}

// The *, _ or ~ from `from` to `to` in the line. at: where they went in the plain text; left: how many are still there.
function run(s, from, to, at) {
  const before = beside(s.slice(/[\udc00-\udfff]/.test(s[from - 1]) ? from - 2 : Math.max(0, from - 1), from));
  const after = beside(to < s.length ? String.fromCodePoint(s.codePointAt(to)) : '');
  const marks = s[from] !== '~'; // (bold and italics open and close next to a ~, whatever is on the other side)
  const opens = !after.edge || (after.hard && (before.edge || before.wide)) || (marks && s[to] === '~');
  const closes = !before.edge || (before.hard && (after.edge || after.wide)) || (marks && s[from - 1] === '~');
  const inWord = s[from] === '_'; // where _ is only a sign
  return { at, size: to - from, left: to - from, sign: s[from], opens: opens && (!inWord || before.any || !closes), closes: closes && (!inWord || after.any || !opens) };
}

function withoutMarks(text, runs) {
  const open = { '*': [], _: [], '~': [] };
  for (const r of runs) {
    const waiting = open[r.sign];
    if (r.closes)
      for (let i = waiting.length - 1; i >= Math.max(0, waiting.length - LOOK_BACK) && r.left; i--) {
        const o = waiting[i];
        if (r.sign === '~' ? o.size !== r.size || r.size > 2 : (o.closes || r.opens) && r.size % 3 && (o.size + r.size) % 3 === 0) continue;
        const pairs = Math.min(o.left, r.left);
        o.left -= pairs;
        r.left -= pairs;
        waiting.length = o.left ? i + 1 : i;
        // **a _b** c_ has no italics: they would end outside of the bold text.
        for (const inside of Object.values(open)) while (inside.at(-1)?.at > o.at) inside.pop();
      }
    if (r.left && r.opens) waiting.push(r);
  }
  let out = '';
  let last = 0;
  for (const r of runs) {
    // Bold that goes on in the next line has only one end here.
    if (r.left === r.size && r.size > 1 && r.size < 4 && r.opens !== r.closes) r.left = 0;
    out += text.slice(last, r.at) + r.sign.repeat(r.left);
    last = r.at + r.size;
  }
  return out + text.slice(last);
}
