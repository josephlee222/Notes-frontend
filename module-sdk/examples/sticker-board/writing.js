// Words on the board: how they are broken into lines, and what they are written on. The lines are made here and not by the browser,
// so that they are the same on the board, in a picture of it, and wherever a thing's size is needed.

/** The hand that they are written in. The font has no Japanese or Chinese: those are written with a round one of the device's. */
export const WRITING = { font: '"Mali", "Hiragino Maru Gothic ProN", "Yuanti SC", "Yuanti TC", "BIZ UDPGothic", system-ui, sans-serif', weight: 600, size: 22, line: 29, widest: 230, known: 0 };
export const MOST_LETTERS = 600;

// Where a line may be broken: at spaces, and between Japanese and Chinese signs, but not before what closes or after what opens.
const WIDE = '\\u2E80-\\u30FF\\u3400-\\u9FFF\\uAC00-\\uD7AF\\uF900-\\uFAFF\\uFF00-\\uFFEF';
const CLOSES = '、。，．,.!?！？：；:;）)」』】〉》”’…ーぁぃぅぇぉっゃゅょァィゥェォッャュョ々';
const OPENS = '（(「『【〈《“‘';
const PIECE = new RegExp(`\\s+|[${OPENS}]*[${WIDE}][${CLOSES}]*|[^\\s${WIDE}]+[${CLOSES}]*`, 'gu');

/** Break a text into lines no wider than `widest`. measure(text): how wide it is. */
export function linesOf(text, widest, measure) {
  const out = [];
  for (const row of text.replace(/\r/g, '').split('\n')) {
    let line = '';
    for (let piece of row.match(PIECE) || []) {
      if (/^\s+$/.test(piece)) {
        if (line) line += ' ';
        continue;
      }
      if (line.trim() && measure(line + piece) > widest) {
        out.push(line.trimEnd());
        line = '';
      }
      // A word wider than the whole line is cut.
      while (measure(piece) > widest) {
        const signs = [...piece];
        let fits = 1;
        while (fits < signs.length && measure(signs.slice(0, fits + 1).join('')) <= widest) fits++;
        if (fits === signs.length) break;
        out.push(signs.slice(0, fits).join(''));
        piece = signs.slice(fits).join('');
      }
      line += piece;
    }
    out.push(line.trimEnd());
  }
  while (out.length > 1 && !out.at(-1)) out.pop();
  while (out.length > 1 && !out[0]) out.shift();
  return out;
}

let pen = null;
const widths = new Map();
/** How wide a text is in that hand. */
export function widthOf(text) {
  if (!widths.has(text)) {
    pen ??= document.createElement('canvas').getContext('2d');
    pen.font = `${WRITING.weight} ${WRITING.size}px ${WRITING.font}`;
    if (widths.size > 5000) widths.clear();
    widths.set(text, pen.measureText(text).width);
  }
  return widths.get(text);
}
/** The font came: what was measured before was another one. */
export function measureAgain() {
  widths.clear();
  WRITING.known++;
}
