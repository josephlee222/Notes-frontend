// Cards as text. Cards live in notes, in ```flashcards blocks:
//
//   bonjour :: hello          a card: the front, then the back
//   le chat ::: the cat       two cards: asked both ways
//   Q: What is a haiku?       a card over several lines, up to the next empty line or Q:
//   A: A poem of three lines:
//   5, 7 and 5 syllables
//
// Nothing here touches the page or the network, so it is tested on its own (cards.test.js).

export const LANGUAGE = 'flashcards';

// ---- Reading a block -------------------------------------------------------------------------------------------------

// Japanese and Chinese keyboards type full-width colons. (Two colons are a separator: "Q :: Quebec" is a card.)
const QUESTION = /^(?:Q|問|问)\s*[:：](?![:：])\s*(.*)$/i;
const ANSWER = /^(?:A|答)\s*[:：](?![:：])\s*(.*)$/i;
const BULLET = /^[-*+•]\s+/;
const FENCE = /^\s*(?:`{3,}|~{3,}(?!~))[^\s`]*\s*$/;

/** [front, back, both] of a "front :: back" line, or null. A separator with spaces around it wins, so code like
 *  std::vector can be on a card. `strict`: no other will do, for text outside a block. */
function split(line, strict = false) {
  const m = /^(.*?\S)\s+(:::?|：：：?)\s+(\S.*)$/.exec(line) || (strict ? /^(.*?[^\s:：])\s*(：：：?)\s*([^\s:：].*)$/ : /^(.*?[^\s:：])\s*(:::?|：：：?)\s*([^\s:：].*)$/).exec(line);
  return m ? [m[1].trim(), m[3].trim(), m[2].length === 3] : null;
}

/** Going through lines: whether the text after this one still belongs to a Q:/A: card. */
const inLong = (open, line) => !!line.trim() && (open || QUESTION.test(line.trim().replace(BULLET, '')));

/** The cards in a block's text: { cards: [{ front, back, both }], odd: [lines that aren't cards] }. */
export function parse(code, strict = false) {
  const cards = [];
  const odd = [];
  let open = null; // a Q:/A: card being read: { q: [], a: null | [] , raw: [] }
  const close = () => {
    if (!open) return;
    const front = open.q.join('\n').trim();
    const back = (open.a || []).join('\n').trim();
    if (front && back) cards.push({ front, back, both: false });
    else odd.push(...open.raw);
    open = null;
  };
  for (const raw of code.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      close();
      continue;
    }
    const text = line.replace(BULLET, '');
    const q = QUESTION.exec(text);
    if (q) {
      close();
      open = { q: [q[1]], a: null, raw: [line] };
      continue;
    }
    if (open) {
      const a = !open.a && ANSWER.exec(text);
      open.raw.push(line);
      if (a) open.a = [a[1]];
      else (open.a || open.q).push(line);
      continue;
    }
    const pair = split(text, strict) || (text !== line && split(line, strict)); // ("- :: minus")
    if (pair) cards.push({ front: pair[0], back: pair[1], both: pair[2] });
    else odd.push(line);
  }
  close();
  return { cards, odd };
}

// ---- Blocks in a note ------------------------------------------------------------------------------------------------

/** A note's fenced code blocks: [{ language, from, to, closed, mark, quote, lead }]. from and to are the line numbers of
 *  the fences (to: the line after the block when nobody closed it), mark is the fence itself, quote how many ">" stand
 *  before it, and lead what every line of the block starts with. */
function fences(lines) {
  const out = [];
  let open = null;
  const end = (to, closed) => {
    out.push({ ...open, to, closed });
    open = null;
  };
  lines.forEach((line, i) => {
    if (open) {
      const mark = /^(?:\s*>)*\s*(`{3,}|~{3,})\s*$/.exec(line)?.[1];
      if (mark?.[0] === open.mark[0] && mark.length >= open.mark.length) return end(i, true);
      // A quote or a list item takes its block along when it ends.
      if (open.quote ? /^\s*>/.test(line) : !line.trim() || line.search(/\S/) >= open.indent) return undefined;
      end(i, false);
    }
    // (Also inside quotes and lists, where every line starts with "> " or spaces.)
    const m = /^((?:\s*>)*\s*)((?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$/.exec(line);
    if (!m || (m[3][0] === '`' && m[4].includes('`'))) return undefined;
    const lead = m[1] + ' '.repeat((m[2] || '').length);
    open = { mark: m[3], language: m[4].trim().split(/\s/, 1)[0].toLowerCase(), quote: m[1].split('>').length - 1, lead, indent: m[2] ? lead.length : 0, from: i };
    return undefined;
  });
  if (open) end(lines.length, false);
  return out;
}

const linesOf = (content) => (content || '').split(/\r?\n/);
/** The lines inside a block, without the ">" of the quote around it. */
function inner(lines, { from, to, quote }) {
  const own = lines.slice(from + 1, to);
  return quote ? own.map((l) => l.replace(new RegExp(`^(?:\\s*>){1,${quote}} ?`), '')) : own;
}

/** The cards written in a note, as parse() gives them. */
export function cardsIn(content) {
  const lines = linesOf(content);
  const found = fences(lines).filter((f) => f.language === LANGUAGE).map((f) => parse(inner(lines, f).join('\n')));
  return found.flatMap((f) => f.cards);
}

// ---- What is asked ---------------------------------------------------------------------------------------------------

const normal = (s) => s.normalize('NFC').replace(/\s+/g, ' ').trim();

/** A short, stable name for a text (cyrb53, the first 8 characters in base 36). */
export function hash(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(8, '0').slice(-8);
}

/**
 * Everything a list of cards asks: [{ id, plain, sum, pair, question, answer, reverse }]. A card asked both ways
 * gives two. `id` comes from the question, so changing an answer (or moving the card) keeps what was learnt; `sum` comes
 * from the answer, so a card whose question was corrected is found again (decks.js). `pair` is the card both ways share.
 * Two cards with one question (bank: money, bank: river) are told apart by their answers: the first has the `plain`
 * id, of the question alone, the others `plain.sum`.
 */
export function asks(cards) {
  const out = [];
  const ids = new Set();
  const seen = new Set();
  const add = (question, answer, reverse, pair) => {
    const q = normal(question);
    const a = normal(answer);
    const same = `${reverse}\n${q}\n${a}`;
    if (seen.has(same)) return; // written twice
    seen.add(same);
    const plain = (reverse ? '~' : '') + hash(q);
    const sum = hash(a);
    const id = ids.has(plain) ? `${plain}.${sum}` : plain;
    if (ids.has(id)) return;
    ids.add(id);
    out.push({ id, plain, sum, pair, question, answer, reverse });
  };
  cards.forEach((c, i) => add(c.front, c.back, false, i));
  // Backwards after all the forwards: people first learn to recognise a word, then to come up with it.
  cards.forEach((c, i) => c.both && add(c.back, c.front, true, i));
  return out;
}

/** The language of a list of cards when its script gives it away, for the right shapes of shared characters. */
export function scriptOf(cards) {
  const text = cards.map((c) => c.front + c.back).join('');
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\uac00-\ud7af]/.test(text)) return 'ko';
  return null;
}

// ---- Writing cards ---------------------------------------------------------------------------------------------------

/** A card as text for a block. */
export function toText({ front, back, both }) {
  const f = front.trim();
  const b = back.trim();
  const line = `${f} ${both ? ':::' : '::'} ${b}`;
  const short = BULLET.test(line) ? `- ${line}` : line; // (one bullet is taken off when it is read)
  const [card] = parse(short).cards;
  if (card?.front === f && card.back === b && card.both === !!both) return short;
  // Several lines (an empty one would end the card, a fence the block), or a front that reads like something else.
  const tight = (text) => text.split(/\r?\n/).filter((l, i) => l.trim() && (!i || !FENCE.test(l))).join('\n');
  const long = (q, a) => `Q: ${tight(q)}\nA: ${tight(a)}\n`;
  return both ? `${long(f, b)}\n${long(b, f)}` : long(f, b);
}

/** The note's text with cards added: at the end of its last flashcards block, or in a new block at the end. */
export function addCards(content, cards) {
  const text = cards.map(toText).join('\n').trimEnd();
  if (!text) return content || '';
  const lines = linesOf(content);
  const all = fences(lines);
  const last = all.filter((f) => f.language === LANGUAGE).at(-1);
  if (!last) {
    // (Code nobody closed goes on to the end of the note: close it, or the cards would be part of it.)
    const open = all.at(-1);
    const before = (content || '').trimEnd() + (open?.to === lines.length ? `\n${open.lead}${open.mark}` : '');
    return `${before}${before ? '\n\n' : ''}\`\`\`${LANGUAGE}\n${text}\n\`\`\`\n`;
  }
  const own = inner(lines, last);
  while (own.length && !own.at(-1).trim()) own.pop();
  const at = last.from + 1 + own.length;
  const add = text.split('\n').map((l) => (last.lead + l).trimEnd());
  // After a Q:/A: card comes an empty line, or what follows would be part of its answer.
  if (own.reduce(inLong, false)) add.unshift(last.lead.trimEnd());
  if (!last.closed) add.push(last.lead + last.mark);
  return [...lines.slice(0, at), ...add, ...lines.slice(last.to)].join('\n');
}

/** The text of a new note with what fromText() read. Lines that aren't cards yet go along: they are the person's text,
 *  and can be finished in the note. */
export function deckText({ cards, odd }) {
  const lines = cards.length ? cards.map(toText).join('\n').trimEnd().split('\n') : [];
  if (odd.length && lines.reduce(inLong, false)) lines.push('');
  return ['```' + LANGUAGE, ...lines, ...odd, '```', ''].join('\n');
}

// ---- Finding pairs in ordinary text ----------------------------------------------------------------------------------

const BOLD = /^(\*\*|__)(.+?)\1\s*(.*)$/;
/** Without the bold marks around all of it. */
const bare = (s) => {
  const m = BOLD.exec(s.trim());
  return m && !m[3] ? m[2].trim() : s.trim();
};

/** The two halves of a line of ordinary text that reads like "word - meaning", or null. */
function halves(line) {
  const pair = split(line, true);
  if (pair) return pair;
  // **Term**: meaning, **Term:** meaning
  const [, , term = '', rest = ''] = BOLD.exec(line) || [];
  if (/[:：]$/.test(term) ? rest : /^(?:[:：–—=→]|-(?=\s))\s*\S/.test(rest)) return [term.replace(/[:：]$/, '').trim(), rest.replace(/^[:：–—=→-]\s*/, ''), false];
  const dash = /^(\S.{0,80}?)\s+(?:-|–|—|=|→|->|=>)\s+(\S.*)$/.exec(line);
  return dash ? [dash[1].trim(), dash[2].trim(), false] : null;
}

// (Cells may hold an escaped \|.)
const cellsOf = (row) => (row.trim().replace(/^\|/, '').match(/(?:\\.|[^|\\])+|(?=\|\|)/g) || []).map((c) => c.replace(/\\\|/g, '|').trim());

/** Pairs in a note's text outside code blocks, to offer as cards: tables (their first two columns), "a :: b",
 *  Q:/A: lines, "**Term**: meaning", and list items like "- word - meaning". */
export function findPairs(content) {
  const lines = linesOf(content);
  for (const f of fences(lines)) lines.fill('', f.from, f.to + 1);
  const out = [];
  const add = (front, back, both = false) => bare(front) && bare(back) && out.push({ front: bare(front), back: bare(back), both });
  const loose = []; // lines that may be Q:/A: or "a :: b"
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // A table: a heading row, a row of dashes, rows.
    if (line.includes('|') && /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$/.test(lines[i + 1]?.trim() || '')) {
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) {
        const [a = '', b = ''] = cellsOf(lines[i]);
        add(a, b);
      }
      i--;
      loose.push('');
      continue;
    }
    const item = /^(?:[-*+•]|\d+[.)])\s+(.*)$/.exec(line);
    if (item && /^\[[ xX]\]/.test(item[1])) continue; // a task
    const text = item ? item[1] : line;
    const pair = !QUESTION.test(text) && !ANSWER.test(text) && (item || split(text, true) || /^(\*\*|__)/.test(text)) && halves(text);
    if (pair) add(...pair);
    loose.push(pair ? '' : text);
  }
  for (const c of parse(loose.join('\n'), true).cards) add(c.front, c.back, c.both);
  return out;
}

/** Cards out of text pasted or typed into a form: a block's own lines, columns from a spreadsheet (tabs), or
 *  "word - meaning" lines. { cards, odd } */
export function fromText(text) {
  let open = false; // in a Q:/A: card, whose lines stay as they are
  const rows = text.split(/\r?\n/).filter((line) => !FENCE.test(line)).map((line) => {
    open = inLong(open, line);
    if (open) return line;
    const cells = line.split('\t').map((c) => c.trim()).filter(Boolean);
    if (cells.length > 1) return toText({ front: cells[0], back: cells[1], both: false });
    const t = line.trim().replace(BULLET, '');
    const pair = !split(t) && halves(t);
    return pair ? toText({ front: pair[0], back: pair[1], both: false }) : line;
  });
  return parse(rows.join('\n'));
}
