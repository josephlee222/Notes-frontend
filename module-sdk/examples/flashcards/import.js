// Cards from other apps: text and table files. Reads what Anki ("Notes in Plain Text"), Quizlet and spreadsheets
// export. Pure, tested in import.test.js.
import { fromText, toText } from './cards.js';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** The words of a little HTML, as Anki keeps its cards. (Text in, text out: it never gets on a page as HTML.) */
const words = (html) =>
  html
    .replace(/<img[^>]*>|\[sound:[^\]]*\]/gi, '')
    .replace(/<ruby>|<\/ruby>|<rp>[^<]*<\/rp>/gi, '')
    .replace(/<rt>([^<]*)<\/rt>/gi, '[$1]')
    .replace(/<(b|strong)>([^<]+)<\/\1>/gi, '**$2**')
    .replace(/<(?:br|\/div|\/p|\/li)\b[^>]*>/gi, '\n')
    .replace(/<\/?[a-z][^<>]*>/gi, '')
    .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,6}));/gi, (all, dec, hex, name) => {
      const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
      return code ? (code <= 0x10ffff ? String.fromCodePoint(code) : '') : (ENTITIES[name?.toLowerCase()] ?? all);
    })
    .split('\n').map((l) => l.trim()).filter(Boolean).join('\n');

/** The rows of a table, with quoted cells as spreadsheets write them. */
export function table(text, mark) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  let began = false; // (a quote in the middle of a cell is a quote)
  const next = () => {
    row.push(cell.trim());
    cell = '';
    began = false;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !began) quoted = began = true;
    else if (c === mark) next();
    else if (c === '\n') {
      next();
      rows.push(row);
      row = [];
    } else if (c !== '\r') {
      cell += c;
      began ||= c !== ' ';
    }
  }
  if (cell || row.length) {
    next();
    rows.push(row);
  }
  return rows.filter((r) => r.some(Boolean));
}

const MARKS = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ', colon: ':' };
/** Which character parts the cells: the one most lines have the same number of. */
function markOf(text) {
  const lines = text.split(/\r?\n/).filter(Boolean).slice(0, 50);
  let best = null;
  for (const mark of ['\t', ';', ',']) {
    const share = lines.filter((l) => l.includes(mark)).length / lines.length;
    if (share > 0.6 && share > (best?.share || 0)) best = { mark, share };
  }
  return best?.mark || null;
}

/**
 * A file's text as lines for a flashcards block, ready to look at and change: { text, cards, odd }, the last two as
 * numbers. The first two columns with something in them are the front and the back.
 */
export function fromFile(name, content) {
  let text = content.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const heads = {};
  while (/^#[\w ]+:/.test(text)) {
    const [line] = text.split('\n', 1);
    const [key, ...value] = line.slice(1).split(':');
    heads[key.trim().toLowerCase()] = value.join(':').trim();
    text = text.slice(line.length + 1);
  }
  const given = heads.separator && (MARKS[heads.separator.toLowerCase()] || heads.separator);
  const mark = given || (/\.(?:csv|tsv)$/i.test(name) || text.includes('\t') ? markOf(text) : null);
  const lines = [];
  if (mark) {
    // (Anki says which columns are not part of the card.)
    const skip = new Set(['guid', 'notetype', 'deck', 'tags'].map((k) => Number(heads[`${k} column`]) - 1));
    for (const row of table(text, mark)) {
      const cells = row.filter((_, i) => !skip.has(i)).map((c) => (/[<&]|\[sound:/.test(c) ? words(c) : c.trim()));
      const [front, back] = [cells[0], cells.slice(1).find(Boolean)];
      const gaps = /\{\{c\d+::/.test(front || '');
      if (gaps) lines.push([front, back].filter(Boolean).join(' :: ').replace(/\n/g, ' '));
      else if (front && back) lines.push(toText({ front, back, both: false }));
      else if (front || back) lines.push((front || back).replace(/\n/g, ' '));
    }
  } else lines.push(text);
  const out = lines.join('\n').trim();
  const { cards, odd } = fromText(out);
  return { text: out, cards: cards.length, odd: odd.length };
}
