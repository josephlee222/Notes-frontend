// Cards as text. Cards live in notes, in ```flashcards blocks:
//
//   bonjour :: hello          a card: the front, then the back
//   le chat ::: the cat       two cards: asked both ways
//   {{Paris}} is in {{France}}   a sentence with gaps: one card for each, asked with that part missing.
//                             {{Paris|city}} shows a hint in the gap, and what comes after :: shows with the answer
//   Q: What is a haiku?       a card over several lines, up to the next empty line or Q:
//   A: A poem of three lines:
//   5, 7 and 5 syllables
//
// A block belongs to the heading above it: headings are the topics of a deck.
//
// Nothing here touches the page or the network, so it is tested on its own (cards.test.js).
import { withoutReadings } from './kana.js';

export const LANGUAGE = 'flashcards';

// ---- Reading a block -------------------------------------------------------------------------------------------------

// Japanese and Chinese keyboards type full-width colons. (Two colons are a separator: "Q :: Quebec" is a card.)
const QUESTION = /^(?:Q|問|问)\s*[:：](?![:：])\s*(.*)$/i;
const ANSWER = /^(?:A|答)\s*[:：](?![:：])\s*(.*)$/i;
const BULLET = /^[-*+•]\s+/;
const FENCE = /^\s*(?:`{3,}|~{3,}(?!~))[^\s`]*\s*$/;
// (None of these patterns goes over a long line again and again: a note's text can come from anyone.)
/** A gap: {{what is missing}} or {{what is missing|hint}}. */
export const GAP = /\{\{(?=[^{}|]*[^{}|\s])([^{}|]+)(?:\|([^{}]*))?\}\}/;
const GAPS = new RegExp(GAP, 'g');
// Every gap is a card with the whole sentence on it, so there is an end to both.
const LONGEST = 5000;
const MOST_GAPS = 50;
/** A line without what is in `code`. */
function withoutCode(line) {
  const parts = line.split(/(`+)/); // text, `, text, `, ...
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    const end = i % 2 ? parts.indexOf(parts[i], i + 1) : -1;
    if (end > 0) i = end;
    else out += parts[i];
  }
  return out;
}
/** Whether a front is a sentence with gaps. With a back it needs words around them: "{{x}} :: what it does" asks for the
 *  back, like any other card. */
export function hasGaps(front, back = '') {
  if (front.length > LONGEST || !GAP.test(front) || front.match(GAPS).length > MOST_GAPS) return false;
  const plain = back && withoutCode(front);
  return !back || (GAP.test(plain) && /[\p{L}\p{N}]/u.test(plain.replace(GAPS, '')));
}
// Anki writes them as {{c1::what is missing::hint}}. One inside another is a gap of its own, and the outer one words.
const ANKI = /\{\{c\d+::((?:(?!::|\}\}|\{\{).)+)(?:::((?:(?!\}\}|\{\{).)*))?\}\}/g;
const AROUND = /\{\{c\d+::((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/g;
const fromAnki = (line) =>
  line.includes('{{c')
    ? line
        .replace(ANKI, (_, text, hint) => `{{${text.replace(/[{}|]/g, ' ').trim()}${hint ? `|${hint.replace(/[{}]/g, ' ').trim()}` : ''}}}`)
        .replace(AROUND, (_, text) => (text.lastIndexOf('::') > text.lastIndexOf('}}') ? text.slice(0, text.lastIndexOf('::')) : text))
    : line;

/** Only what comes after the colons: half a card (halfText()). */
const HALF = /^(?::::?|：：：?)\s/;
const SPACED = /^(.*?\S)\s+(:::?|：：：?)\s+(\S.*)$/;
/** [front, back, both] of a "front :: back" line, or null. A separator with spaces around it wins, so code like
 *  std::vector can be on a card. `strict`: no other will do, for text outside a block. */
function split(line, strict = false) {
  if (HALF.test(line)) return null;
  const m = SPACED.exec(line) || (strict ? /^(.*?[^\s:：])\s*(：：：?)\s*([^\s:：].*)$/ : /^(.*?[^\s:：])\s*(:::?|：：：?)\s*([^\s:：].*)$/).exec(line);
  return m ? [m[1].trim(), m[3].trim(), m[2].length === 3] : null;
}

/** Going through lines: whether the text after this one still belongs to a Q:/A: card. */
const inLong = (open, line) => !!line.trim() && (open || QUESTION.test(line.trim().replace(BULLET, '')));

/** The cards in a block's text: { cards: [{ front, back, both, gaps? }], odd: [lines that aren't cards] }. A sentence
 *  with gaps is a card with `gaps: true`: its text is in `front`, and `back` is what shows with the answer, or ''. */
export function parse(code, strict = false) {
  const { cards, odd } = scan(code, strict);
  return { cards: cards.map(({ from: _from, to: _to, ...card }) => card), odd: odd.map(({ text }) => text) };
}

/** The same, each card with its lines in the block: from, and to (the line after it), and each other line as { text, at }. */
function scan(code, strict = false) {
  const cards = [];
  const odd = [];
  let open = null; // a Q:/A: card being read: { q: [], a: null | [], raw: [], from }
  const close = (to) => {
    if (!open) return;
    const front = open.q.join('\n').trim();
    const back = (open.a || []).join('\n').trim();
    if (front && back) cards.push({ front, back, both: false, from: open.from, to });
    else open.raw.forEach((text, i) => odd.push({ text, at: open.from + i }));
    open = null;
  };
  const lines = code.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return close(i);
    const text = line.replace(BULLET, '');
    const q = QUESTION.exec(text);
    if (q) {
      close(i);
      open = { q: [q[1]], a: null, raw: [line], from: i };
      return undefined;
    }
    if (open) {
      const a = !open.a && ANSWER.exec(text);
      open.raw.push(line);
      if (a) open.a = [a[1]];
      else (open.a || open.q).push(line);
      return undefined;
    }
    const at = { from: i, to: i + 1 };
    const sentence = strict || HALF.test(text) ? '' : fromAnki(text);
    const [front, back] = SPACED.test(sentence) ? split(sentence) : [sentence, ''];
    if (hasGaps(front, back)) return void cards.push({ front, back, both: false, gaps: true, ...at });
    const pair = split(text, strict) || (text !== line && split(line, strict)); // ("- :: minus")
    if (pair) cards.push({ front: pair[0], back: pair[1], both: pair[2], ...at });
    else odd.push({ text: line, at: i });
    return undefined;
  });
  close(lines.length);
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
/** The lines inside a block, without what every line of the quote or list around it starts with. */
function inner(lines, { from, to, quote, lead }) {
  const own = lines.slice(from + 1, to);
  if (!lead) return own;
  const indent = lead.length - lead.lastIndexOf('>') - 1;
  const start = new RegExp(quote ? `^(?:\\s*>){1,${quote}}\\s{0,${Math.max(1, indent)}}` : `^\\s{0,${indent}}`);
  return own.map((l) => l.replace(start, ''));
}
/** The note's lines with other ones in a block. Its fence gets longer when one of them would close it. */
function putInner(lines, block, own) {
  const { from, to, closed, lead } = block;
  const sign = block.mark[0];
  const ends = new RegExp(`^(?:\\s*>)*\\s*(${sign}{3,})\\s*$`);
  const longest = own.reduce((most, l) => Math.max(most, (l.includes(sign.repeat(3)) && ends.exec(l)?.[1].length) || 0), 0);
  const mark = longest < block.mark.length ? block.mark : sign.repeat(longest + 1);
  const end = closed ? lines[to].replace(block.mark, mark) : null;
  return [...lines.slice(0, from), lines[from].replace(block.mark, mark), ...own.map((l) => (lead + l).trimEnd()), ...(closed ? [end, ...lines.slice(to + 1)] : [lead + mark, ...lines.slice(to)])];
}

const HEADING = /^ {0,3}#{1,6}\s+(\S.*)$/;
/** A heading's words, without the marks around them. */
const wordsOf = (heading) => heading.slice(0, 300).replace(/\s+#+\s*$/, '').replace(/!?\[([^\]]*)\]\([^()]*\)/g, '$1').replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2').trim();

/** The cards written in a note, as parse() gives them, each with its `topic`: the heading above its block, or null. */
export function cardsIn(content) {
  const lines = linesOf(content);
  return withTopics(lines, fences(lines)).flatMap((f) => parse(inner(lines, f).join('\n')).cards.map((card) => ({ ...card, topic: f.topic })));
}

/** The flashcards blocks of a note, each with its `topic`, the heading above it. */
function withTopics(lines, all) {
  const out = [];
  let topic = null;
  let at = 0;
  for (const f of all) {
    for (; at < f.from; at++) {
      const heading = HEADING.exec(lines[at])?.[1];
      if (heading) topic = wordsOf(heading) || null;
    }
    // (Not in code: a "# comment" there isn't a heading.)
    at = f.closed ? f.to + 1 : f.to;
    if (f.language === LANGUAGE) out.push({ ...f, topic });
  }
  return out;
}

/** The topics of a list of cards, in their order; [] when they are all one. */
export function topicsOf(cards) {
  const all = [...new Set(cards.map((c) => c.topic ?? null))];
  return all.length > 1 ? all : [];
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

/** Which way round a deck asks its cards: as they are written, both ways, or only the back first. */
export const WAYS = ['written', 'both', 'back'];

/** A sentence with only the gap at `place` left in it, as `keep` writes that one. */
function gapAt(text, place, keep) {
  let i = 0;
  return text.replace(GAPS, (_, words, hint) => (i++ === place ? keep(words.trim(), hint?.trim()) : words.trim()));
}

/**
 * Everything a list of cards asks: [{ id, plain, sum, pair, question, answer, reverse, want?, extra? }]. A card asked both
 * ways gives two, a sentence one for each gap: its question has {{}} (or {{|hint}}) where the gap is, its answer has the
 * words there in {{}}, `want` is those words, and `extra` what shows with the answer. `id` comes from the question, so
 * changing an answer, moving the card or writing readings above its words keeps what was learnt; `sum` comes from the
 * answer, so a card whose question was corrected is found again (decks.js). `pair` is the card's place in the list, which
 * both its ways share. Two cards with one question (bank: money, bank: river) are told apart by their answers: the first
 * has the `plain` id, of the question alone, the others `plain.sum`.
 */
export function asks(cards, way = 'written') {
  const out = [];
  const ids = new Set();
  const seen = new Set();
  const add = (question, answer, reverse, pair, gap = null) => {
    const asked = gap ? gap.plain : question;
    const q = normal(withoutReadings(asked));
    const a = normal(gap ? gap.want : answer);
    const same = `${reverse}\n${normal(asked)}\n${a}`;
    if (seen.has(same)) return; // written twice
    seen.add(same);
    const plain = (reverse ? '~' : '') + hash(q);
    const sum = hash(a);
    const id = ids.has(plain) ? `${plain}.${sum}` : plain;
    if (ids.has(id)) return;
    ids.add(id);
    out.push({ id, plain, sum, pair, question, answer, reverse, ...(gap && { want: gap.want }), ...(gap?.extra && { extra: gap.extra }) });
  };
  cards.forEach((c, i) => {
    if (!c.gaps) return way !== 'back' && add(c.front, c.back, false, i);
    [...c.front.matchAll(GAPS)].forEach(([, words], place) => {
      const question = gapAt(c.front, place, (_, hint) => (hint ? `{{|${hint}}}` : '{{}}'));
      add(question, gapAt(c.front, place, (text) => `{{${text}}}`), false, i, { plain: gapAt(c.front, place, () => '{{}}'), want: words.trim(), extra: c.back });
    });
    return undefined;
  });
  // Backwards after all the forwards: people first learn to recognise a word, then to come up with it.
  cards.forEach((c, i) => !c.gaps && (c.both || way !== 'written') && add(c.back, c.front, true, i));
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
export function toText({ front, back = '', both, gaps }) {
  if (gaps) {
    const line = front.replace(/\s+/g, ' ').trim();
    // (What would make it something else than a sentence with gaps goes.)
    const safe = QUESTION.test(line.replace(BULLET, '')) || SPACED.test(line) ? line.replace(/\s+(?:：|:){2,3}\s+/g, ': ').replace(QUESTION, '$1') : line;
    const more = back.trim().replace(/\s*\n\s*/g, '<br>');
    return `${BULLET.test(safe) ? '- ' : ''}${safe}${more && ` :: ${more}`}`;
  }
  const f = front.trim();
  const b = back.trim();
  const line = `${f} ${both ? ':::' : '::'} ${b}`;
  const short = BULLET.test(line) ? `- ${line}` : line; // (one bullet is taken off when it is read)
  const [card] = parse(short).cards;
  if (card?.front === f && card.back === b && card.both === !!both && !card.gaps) return short;
  // Several lines (an empty one would end the card), or a front that reads like something else.
  const tight = (text, ...marks) =>
    text
      .split(/\r?\n/)
      .filter((l) => l.trim())
      // (A line like "A: Paris" would start the answer: it stays with the one before.)
      .reduce((out, l) => (out ? `${out}${marks.some((m) => m.test(l.trim().replace(BULLET, ''))) ? '<br>' : '\n'}${l}` : l), '');
  const long = (q, a) => `Q: ${tight(q, QUESTION, ANSWER)}\nA: ${tight(a, QUESTION)}\n`;
  return both ? `${long(f, b)}\n${long(b, f)}` : long(f, b);
}

/** A block's text with cards added at its end. */
export const addIn = (code, cards) => addText(code, cards.map(toText).join('\n').trimEnd());
/** The same with any text. */
export function addText(code, text) {
  const own = code.split(/\r?\n/);
  while (own.length && !own.at(-1).trim()) own.pop();
  // After a Q:/A: card comes an empty line, or what follows would be part of its answer.
  if (own.reduce(inLong, false)) own.push('');
  return [...own, text].join('\n');
}

/** The note's text with cards added: at the end of its last flashcards block (of a `topic`, as cardsIn() names it, if that
 *  is still there), or in a new block at the end. */
export function addCards(content, cards, topic) {
  const text = cards.map(toText).join('\n').trimEnd();
  if (!text) return content || '';
  const lines = linesOf(content);
  const all = fences(lines);
  const blocks = withTopics(lines, all);
  const last = (topic !== undefined && blocks.filter((f) => f.topic === topic).at(-1)) || blocks.at(-1);
  if (!last) {
    // (Code nobody closed goes on to the end of the note: close it, or the cards would be part of it.)
    const open = all.at(-1);
    const before = (content || '').trimEnd() + (open?.to === lines.length ? `\n${open.lead}${open.mark}` : '');
    return `${before}${before ? '\n\n' : ''}${newBlock(text.split('\n'))}`;
  }
  return putInner(lines, last, addIn(inner(lines, last).join('\n'), cards).split('\n')).join('\n');
}
const newBlock = (own) => `${putInner(['```' + LANGUAGE, '```'], { from: 0, to: 1, closed: true, lead: '', mark: '```' }, own).join('\n')}\n`;

/** Whether two cards say the same. */
export const sameCard = (a, b) => a.front === b.front && a.back === b.back && !!a.both === !!b.both && !!a.gaps === !!b.gaps;

/** A block's text with `card` written as `next`, or without it when that is null. A card written twice becomes one. */
export function editIn(code, card, next) {
  const lines = code.split(/\r?\n/);
  const found = scan(code).cards.filter((c) => sameCard(c, card));
  // (From the last one up, so the line numbers of the others stay right.)
  found.reverse().forEach(({ from, to }, i) => putCard(lines, from, to, i === found.length - 1 ? next : null));
  return lines.join('\n');
}
/** Puts a card in the place of the lines from `from` to the one before `to`, or just takes them out. */
function putCard(lines, from, to, card) {
  const add = [];
  // (What follows isn't part of the answer before it.)
  if (!card && lines[to]?.trim() && !QUESTION.test(lines[to].trim().replace(BULLET, '')) && lines.slice(0, from).reduce(inLong, false)) add.push('');
  if (card) {
    const text = toText(card).trimEnd().split('\n');
    // Its bullet and its place in the line stay, if it is still one line that says the same with them.
    const lead = /^\s*(?:[-*+•]\s+)?/.exec(lines[from])[0];
    const [kept] = text.length === 1 ? parse(lead + text[0]).cards : [];
    add.push(...(kept && sameCard(kept, parse(text[0]).cards[0] || {}) ? [lead + text[0]] : text));
    // An empty line where a longer card would go on into it, or it into the next.
    if (lines.slice(0, from).reduce(inLong, false) && !QUESTION.test(add[0].trim().replace(BULLET, ''))) add.unshift('');
    if (add.reduce(inLong, false) && lines[to]?.trim() && !QUESTION.test(lines[to].trim().replace(BULLET, ''))) add.push('');
  }
  lines.splice(from, to - from, ...add);
}

// ---- Lines that aren't cards yet -------------------------------------------------------------------------------------

const oneLine = (text) => text.trim().replace(/\s*\n\s*/g, '<br>');
/** What is typed of a card so far, as a line that isn't one yet: "bonjour ::", or ":: hello". */
export function halfText({ front, back }) {
  const [f, b] = [front, back].map(oneLine);
  const line = `${f && `${BULLET.test(f) ? '- ' : ''}${f} `}::${b && ` ${b}`}`;
  // (With colons of its own it would read as a card: std::vector. A question without an answer doesn't.)
  return !b && parse(line).cards.length ? `Q: ${f}` : line;
}

/** The front and the back in such a line. */
export function startOf(line) {
  const text = line.replace(BULLET, '');
  if (/\S\s+::$/.test(text)) return { front: text.replace(/\s+::$/, ''), back: '' };
  if (/^::\s/.test(text)) return { front: '', back: text.slice(2).trim() };
  const [question, answer] = [QUESTION, ANSWER].map((mark) => mark.exec(text)?.[1]);
  if (question != null) return { front: question, back: '' };
  if (answer != null) return { front: '', back: answer };
  const at = text.search(/::|：：/);
  return at < 0 ? { front: text, back: '' } : { front: text.slice(0, at).trim(), back: text.slice(at).replace(/^[:：]+/, '').trim() };
}

/** A block's text with half a card at its end, or in the place of the `line` it was. Null when it would change a card. */
export function addHalf(code, half, line = null) {
  const rest = line == null ? code : finish(code, line, null);
  const next = addText(rest, half);
  return JSON.stringify(parse(next).cards) === JSON.stringify(parse(rest).cards) ? next : null;
}

/** A block's text with the card that a line became in its place, or without the line when that is null. (Someone took the
 *  line out meanwhile: the card comes last.) */
export function finish(code, line, card) {
  const at = scan(code).odd.find(({ text }) => text === line)?.at;
  if (at == null) return card ? addIn(code, [card]) : code;
  const lines = code.split(/\r?\n/);
  putCard(lines, at, at + 1, card);
  return lines.join('\n');
}

/** The note's text with `card` written as `next`, or without it when that is null, in all its flashcards blocks. */
export function editCard(content, card, next) {
  let lines = linesOf(content);
  let left = next;
  for (const f of fences(lines).filter((x) => x.language === LANGUAGE).reverse()) {
    const code = inner(lines, f).join('\n');
    if (!scan(code).cards.some((c) => sameCard(c, card))) continue;
    // (In more than one block: it stays in the last.)
    const now = editIn(code, card, left);
    left = null;
    lines = putInner(lines, f, now ? now.split('\n') : []);
  }
  return lines.join('\n');
}

/** The text of a new note with what fromText() read. Lines that aren't cards yet go along: they are the person's text,
 *  and can be finished in the note. */
export function deckText({ cards, odd }) {
  const lines = cards.length ? cards.map(toText).join('\n').trimEnd().split('\n') : [];
  if (odd.length && lines.reduce(inLong, false)) lines.push('');
  return newBlock([...lines, ...odd]);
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
    // (Unless it is a card already, with a tab beside its colons.)
    const cells = SPACED.test(line) ? [] : line.split('\t').map((c) => c.trim()).filter(Boolean);
    if (cells.length > 1) {
      const front = fromAnki(cells[0]);
      return toText({ front, back: cells[1], both: false, gaps: hasGaps(front, cells[1]) });
    }
    const t = line.trim().replace(BULLET, '');
    const pair = !split(t) && !GAP.test(fromAnki(t)) && halves(t);
    return pair ? toText({ front: pair[0], back: pair[1], both: false }) : line;
  });
  return parse(rows.join('\n'));
}
