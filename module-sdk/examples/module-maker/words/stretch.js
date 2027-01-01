// A language to try a layout with: "Add a glass" becomes "[Ãdd ã glãss ····]". It can still be read, so one sees at once what gets cut off when words are
// longer than in English, and what isn't translated at all: that is what has no brackets around it.
import { OWN } from '../../../kit/words.js';
import { WORDS } from '../made/words.js';
import { textsOf } from '../model/words.js';

const LIKE = Object.fromEntries('AÃ CÇ EÉ IÎ NÑ OÖ UÛ YÝ aã cç eé iî nñ oö uû yý'.split(' ').map(([from, to]) => [from, to]));
const HOLE = /(\{\{|\}\}|\{[^{}]*\})/;
const LONGER = 0.4;

/** What stands in {…} stays as it is. */
export function stretched(text) {
  const pieces = String(text ?? '').split(HOLE);
  const words = pieces.filter((piece, i) => i % 2 === 0).join('');
  if (!words.trim()) return String(text ?? '');
  // (In groups, so that it goes on in the next line where there is one, as words do.)
  const more = Math.max(2, Math.ceil(words.length * LONGER) - 2);
  const dots = '·'.repeat(more).match(/.{1,6}/g).join(' ');
  return `[${pieces.map((piece, i) => (i % 2 ? piece : [...piece].map((c) => LIKE[c] ?? c).join(''))).join('')} ${dots}]`;
}

/** All words of a module in it, like project.words[language]. The ones that its parts bring along are there too ("Cancel", "Yes"). */
export const stretchWords = (project) =>
  Object.fromEntries([...Object.keys(OWN.ja), ...Object.keys(WORDS.ja), ...textsOf(project).map(({ text }) => text)].map((text) => [text, stretched(text)]));
