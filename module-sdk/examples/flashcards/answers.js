// Whether a typed answer is right, and the answers to choose from. Pure, tested in answers.test.js.
import { hiragana, onlyReadings, romaji, sameSound, withoutReadings } from './kana.js';
import { chance } from './session.js';

export const RIGHT = 'right';
export const CLOSE = 'close';
export const WRONG = 'wrong';

// ---- Typed answers ---------------------------------------------------------------------------------------------------

// Longer texts are nobody's typed answer, and taking them apart could take seconds.
const MOST = 400;

/** Card text as it is read: without marks, pictures and the readings above words. */
export const plainText = (text) => (text.length > MOST * 4 ? text : stripped(text));
const stripped = (text) =>
  withoutReadings(text)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/(\*\*|__|~~|`)(?=\S)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_](?=\S)([^*_]*[^\s*_])[*_](?![\w*])/g, '$1$2')
    .replace(/\{\{([^{}|]*)(?:\|[^{}]*)?\}\}/g, '$1');

/** The same for spellings that mean the same: capitals, full-width letters, spaces and punctuation don't count. */
const simple = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}'+#%$€£¥=<>^/*]+/gu, ' ')
    .trim();
/** ...nor do a small word before it, and which kana it is in. */
const loose = (text) => hiragana(text.replace(/^(?:to|an?|the) (?=.)/, ''));
const bare = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');

/** How many letters to change to make one of the other; stops looking past `most`. */
function apart(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  let before = null;
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1); // two swapped
    }
    if (Math.min(...next) > most) return most + 1;
    [before, row] = [row, next];
  }
  return row[b.length];
}

const BETWEEN = /[·•・;；/／、,，\n]|\s[-–—|]\s|<br\s*\/?>|\sor\s/;
/** What an answer accepts: all of it, any of its parts ("がっこう · school" takes either), and each without what is in
 *  brackets. */
export function accepted(answer) {
  if (answer.length > MOST) return [simple(answer)];
  const out = new Set();
  const add = (text) => {
    for (const t of [plainText(text), onlyReadings(text)]) {
      out.add(simple(t));
      const short = t.replace(/\([^()]*\)|（[^（）]*）|\[[^[\]]*\]/g, '');
      if (short !== t) out.add(simple(short));
      if (short !== t) out.add(simple(t.replace(/[()（）]/g, ''))); // colo(u)r
    }
  };
  add(answer);
  // (Not between brackets: "yes (softer, polite)" is one part.)
  const outside = answer.replace(/\([^()]*\)|（[^（）]*）/g, ' ');
  for (const part of [...answer.split(BETWEEN), ...outside.split(BETWEEN)]) if (part.trim()) add(part);
  out.delete('');
  return [...out];
}

/** How good a typed answer is: 'right', 'close' (an accent or a letter off) or 'wrong'. */
export function check(typed, answer) {
  const mine = simple(typed.slice(0, MOST * 2));
  if (!mine) {
    // (An answer that is only signs, like "?" or "->".)
    const raw = typed.trim().normalize('NFKC');
    return raw && raw === plainText(answer).trim().normalize('NFKC') ? RIGHT : WRONG;
  }
  const all = accepted(answer);
  if (all.includes(mine)) return RIGHT;
  const easy = loose(mine);
  if (all.some((a) => loose(a) === easy)) return RIGHT;
  if (/^[a-z\u0100-\u017f'\s-]+$/.test(mine.normalize('NFC')) || /^[\w\s'āīūēō-]+$/.test(mine)) {
    const sound = sameSound(mine);
    if (sound && all.some((a) => ((kana) => kana && sameSound(kana) === sound)(romaji(a)))) return RIGHT;
  }
  const near = bare(easy);
  // (One letter in a word of four, two in nine. A number has to be right.)
  if (near.length > MOST) return WRONG;
  const slips = Math.min(2, Math.floor((near.length + 1) / 5));
  const letters = !/\d/.test(near);
  return all.some((a) => ((b) => b === near || (letters && slips && apart(near, b, slips) <= slips))(bare(loose(a)))) ? CLOSE : WRONG;
}

// ---- Choosing from four ----------------------------------------------------------------------------------------------

export const CHOICES = 4;
/** What a card's answer reads like on a button. */
export const choiceText = (ask) => ask.want ?? ask.answer;

const kind = (text) => (/[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? 'j' : /[\uac00-\ud7af]/.test(text) ? 'k' : /\d/.test(text) ? 'n' : 'l') + (/!\[/.test(text) ? 'p' : '');

/**
 * Answers to choose from: [{ text, right }], or null when the deck has no other answers. The wrong ones come from cards
 * like this one, first of the same topic, then of the same length and script; `seed` picks and orders them, the same
 * way every time. topicOf(ask) says what topic a card is of.
 */
export function choices(ask, all, seed, topicOf = () => null) {
  const text = choiceText(ask);
  const right = new Set([simple(plainText(text)) || text]);
  const question = simple(plainText(ask.question)) || ask.question;
  const topic = topicOf(ask);
  const like = kind(text);
  const scored = [];
  for (const a of all) {
    if (a.reverse !== ask.reverse || (a.want == null) !== (ask.want == null)) continue;
    const t = choiceText(a);
    // (Another meaning of the same word would be right, too.)
    if (t === text || (simple(plainText(a.question)) || a.question) === question) continue;
    const long = Math.abs(t.length - text.length) / Math.max(t.length, text.length);
    scored.push([(topicOf(a) === topic ? 0 : 1) + (kind(t) === like ? 0 : 1.5) + long + chance(`${seed} ${a.id}`) * 0.8, t]);
  }
  scored.sort((a, b) => a[0] - b[0]);
  const wrong = [];
  for (const [, t] of scored) {
    const key = simple(plainText(t)) || t;
    if (right.has(key)) continue;
    right.add(key);
    wrong.push({ text: t, right: false });
    if (wrong.length === CHOICES - 1) break;
  }
  if (!wrong.length) return null;
  return [...wrong, { text, right: true }].map((c) => [chance(`${seed} ${c.text}`), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
}
