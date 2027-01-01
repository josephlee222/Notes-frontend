// What stands in {…} in a translation, put right: what the signs are that people and keyboards make of it.
import { holesOff } from '../model/words.js';

const LIKE_BRACES = [[/[｛﹛]/g, '{'], [/[｝﹜]/g, '}']];
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Brackets that a Chinese or Japanese keyboard writes, and {{two}} of them, as they have to be. */
export function plainHoles(text, word) {
  const plain = LIKE_BRACES.reduce((now, [from, to]) => now.replace(from, to), String(word ?? ''));
  return /\{\{/.test(text) ? plain : plain.replace(/\{\{([^{}]*)\}\}/g, '{$1}');
}

/** How many letters have to change to get from one to the other. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The translation with what the original has in {…}: one that is written wrongly becomes the one it is most like, one that is too many goes, and a lost one gets its place back. */
export function fixHoles(text, word) {
  let now = plainHoles(text, word);
  const { missing, more } = holesOff(text, now);
  for (const wrong of more) {
    const [right] = missing.toSorted((a, b) => distance(wrong, a) - distance(wrong, b));
    now = now.replace(new RegExp(`\\{\\s*${escape(wrong)}\\s*\\}`, 'g'), right == null ? '' : `{${right}}`);
    if (right != null) missing.splice(missing.indexOf(right), 1);
  }
  for (const lost of missing) {
    // (Perhaps it is there without its brackets, or in other ones.)
    const bare = new RegExp(`[[(（【「]\\s*${escape(lost)}\\s*[\\])）】」]|(?<![\\p{Script=Latin}\\p{N}_$.{])${escape(lost)}(?![\\p{Script=Latin}\\p{N}_$.}])`, 'u');
    now = bare.test(now) ? now.replace(bare, () => `{${lost}}`) : `${now}${/[\p{Script=Latin}\p{N}]$/u.test(now) ? ' ' : ''}{${lost}}`;
  }
  return more.length ? now.replace(/ {2,}/g, ' ').trim() : now;
}
