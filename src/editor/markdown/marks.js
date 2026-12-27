import { classifyCharacter, isCjk, isCjkOrIvs, isNonCjkPunctuation, isSpaceOrPunctuation, isUnicodeWhitespace } from 'micromark-extension-cjk-friendly-util';

// The marks of a line of text (bold, italics, strikethrough, links), put where Markdown can say them.
//
// ** and the like only count where they touch the text in the right way: never next to a space on the inside, and not
// between a sign on the inside and a letter on the outside. People mark text any way they like (Ctrl+B, "Agenda: ",
// Ctrl+B), so a space or a sign at the edge goes out of the bold when it has to: **Agenda:** budget. The other way out,
// writing the letters around it as codes (&#x20;), makes text that nobody can read, search or find.
//
// The text comes in pieces: { text } or { node } (a tree node for anything else), its marks, the characters it starts
// and ends with in Markdown (first, last), and `br` or `blank` for a line break or only spaces.

const kindOf = (char) => classifyCharacter(char ? char.codePointAt(0) : null);

/** Whether marks between these two characters can start there (open) or end there (close), by the reader's rules. */
export function sides(before, after, mark = '*') {
  const [b, a] = [kindOf(before), kindOf(after)];
  const [signB, signA] = [isNonCjkPunctuation(b), isNonCjkPunctuation(a)];
  const [edgeB, edgeA] = [signB || isUnicodeWhitespace(b), signA || isUnicodeWhitespace(a)];
  const open = !edgeA || (signA && (edgeB || isCjkOrIvs(b)));
  const close = !edgeB || (signB && (edgeA || isCjk(a)));
  // _ also needs a space or a sign on its other side: some_file_name has no italics in it.
  if (mark !== '_') return { open, close };
  return { open: open && (isSpaceOrPunctuation(b) || !close), close: close && (isSpaceOrPunctuation(a) || !open) };
}

export const firstChar = (s) => String.fromCodePoint(s.codePointAt(0));
export const lastChar = (s) => (/[\ud800-\udbff][\udc00-\udfff]$/.test(s) ? s.slice(-2) : s.slice(-1));
const textPiece = (piece, text) => ({ ...piece, text, first: firstChar(text), last: lastChar(text), blank: !text.trim() });

const sameMarks = (a, b) => a.length === b.length && a.every((m, i) => m.eq(b[i]));
const has = (piece, mark) => piece.marks.some((m) => m.eq(mark));
export const without = (piece, mark) => ({ ...piece, marks: piece.marks.filter((m) => !m.eq(mark)) });
const linkOf = (piece) => piece.marks.find((m) => m.type.name === 'link');
const isStrike = (mark) => mark.type.name === 'strike';

/**
 * Spaces and line breaks as Markdown keeps them: none at the ends of the text or of a line (a reader drops them, and a
 * line break at the end would show as a backslash), and in a mark only when it goes on after them. Two or more spaces at
 * the start of a line are an indent someone typed, written as spaces that don't break, which stay (read back in parse.js).
 */
export function tidy(pieces) {
  const parts = pieces.flatMap((p) => {
    if (p.text === undefined) return [p];
    const start = p.text.length - p.text.trimStart().length;
    const end = Math.max(start, p.text.trimEnd().length);
    return [p.text.slice(0, start), p.text.slice(start, end), p.text.slice(end)].filter(Boolean).map((t) => textPiece(p, t));
  });
  const solid = (p) => !p.blank && !p.br;
  const out = [];
  for (let i = 0; i < parts.length; ) {
    if (solid(parts[i])) {
      out.push(parts[i++]);
      continue;
    }
    const from = i;
    while (i < parts.length && !solid(parts[i])) i++;
    const [prev, next] = [parts[from - 1], parts[i]];
    const gap = [];
    for (const p of parts.slice(from, i)) {
      if (p.br && !next) break;
      const marks = prev && next ? p.marks.filter((m) => has(prev, m) && has(next, m)) : [];
      const last = gap.at(-1);
      if (last?.text && p.text && sameMarks(last.marks, marks)) last.text += p.text;
      else gap.push({ ...p, marks });
    }
    const lineEnds = (p, beside) => (p ? p.br : !beside);
    gap.forEach((p, k) => {
      if (p.br) return out.push(p);
      let { text } = p;
      if (lineEnds(gap[k + 1], next)) text = text.replace(/[ \t]+$/, '');
      if (lineEnds(gap[k - 1], prev)) text = text.replace(/^[ \t]+/, (s) => (s === ' ' ? '' : '\u00a0'.repeat(s.replace(/\t/g, '    ').length)));
      return text && out.push(textPiece(p, text));
    });
  }
  return out;
}

/** Tidy pieces as a tree: the pieces, in { mark, children } where they have marks (with `sign`, * or _, for italics). */
export function nest(pieces, before = '\n', after = '\n') {
  const list = [...pieces];
  const out = [];
  // The character a mark after what is written so far would touch. (Two marks of * in a row are read as one, so what
  // counts is the letter before both.)
  const left = (i) => {
    const last = out.at(-1);
    if (!last) return before;
    return last.children && last.mark.type.name === 'link' ? ')' : last.children && last.sign !== '*' ? last.sign : list[i - 1].last;
  };
  for (let i = 0; i < list.length; ) {
    if (!list[i].marks.length) {
      out.push(list[i++]);
      continue;
    }
    const at = left(i);
    const mark = outermost(list, i, at);
    let end = i + 1;
    while (end < list.length && has(list[end], mark)) end++;
    if (mark.type.name === 'link') {
      out.push({ mark, sign: ')', children: nest(list.slice(i, end).map((p) => without(p, mark)), '[', ']') });
      i = end;
      continue;
    }
    if (list[i].blank || list[i].br || !sides(at, edge(list[i], mark, 'first')).open) {
      list.splice(i, 1, ...shed(list[i], mark, 'first'));
      continue;
    }
    end = ending(list, i, end, mark, after);
    if (end === i) {
      list[i] = without(list[i], mark); // no room for it
      continue;
    }
    const [first, last] = [list[i], list[end - 1]];
    const next = list[end];
    const sign = isStrike(mark) ? '~' : mark.type.name === 'italic' && sides(at, edge(first, mark, 'first'), '_').open && sides(edge(last, mark, 'last'), next ? (next.marks.length ? '*' : next.first) : after, '_').close ? '_' : '*';
    const around = isStrike(mark) ? ['~', '~'] : [at, next ? next.first : after];
    out.push({ mark, sign, children: nest(list.slice(i, end).map((p) => without(p, mark)), ...around) });
    i = end;
  }
  return out;
}

// Which mark goes around the others at list[i]: the one that goes on the longest, so that none is cut in two. A link
// before others that are as long, and always right after a letter, where nothing could start before its [.
function outermost(list, i, at) {
  const link = linkOf(list[i]);
  if (link && !sides(at, '[').open) return link;
  let best = link;
  let far = 0;
  for (const mark of [...(link ? [link] : []), ...list[i].marks]) {
    let end = i + 1;
    while (end < list.length && has(list[end], mark)) end++;
    if (end > far) [best, far] = [mark, end];
  }
  return best;
}

// The character a mark touches on the inside: that of the text, or the sign of another mark between them. (Not between
// bold and italics: both can be written with *, which is read as one.)
function edge(piece, mark, side) {
  if (linkOf(piece)) return side === 'first' ? '[' : ')';
  return piece.marks.some((m) => !m.eq(mark) && (isStrike(m) || isStrike(mark))) ? '~' : piece[side];
}

// A piece that `mark` can't start (or end) with: a sign goes out of it, anything else has to do without.
const SIGNS = { first: /^.(?:\p{M}|\u200d.|[\u{1f3fb}-\u{1f3ff}])*/su, last: /.(?:\p{M}|\u200d.|[\u{1f3fb}-\u{1f3ff}])*$/su }; // an emoji can be several characters
function shed(piece, mark, side) {
  const char = piece.text && SIGNS[side].exec(piece.text)[0];
  if (!char || piece.blank || piece.text === char || edge(piece, mark, side) !== piece[side]) return [without(piece, mark)];
  const cut = side === 'first' ? char.length : piece.text.length - char.length;
  const [a, b] = [textPiece(piece, piece.text.slice(0, cut)), textPiece(piece, piece.text.slice(cut))];
  return side === 'first' ? [without(a, mark), b] : [a, without(b, mark)];
}

// Where `mark`, which starts at list[i] and could go on to list[end], can end. What it has to leave out loses it, but a
// link takes it inside.
function ending(list, i, end, mark, after) {
  while (end > i) {
    const last = list[end - 1];
    const next = list[end];
    if (!last.blank && !last.br) {
      if (sides(edge(last, mark, 'last'), next ? (linkOf(next) || next.marks.some(isStrike) ? '~' : next.first) : after).close) break;
      const link = linkOf(last);
      if (link) {
        while (end > i && has(list[end - 1], link)) end--;
        continue;
      }
    }
    const rest = shed(last, mark, 'last');
    list.splice(end - 1, 1, ...rest);
    end += rest.length - 2;
  }
  return end;
}
