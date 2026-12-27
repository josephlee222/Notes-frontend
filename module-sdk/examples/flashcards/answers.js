// Whether a typed answer is right, and the answers to choose from. Pure, tested in answers.test.js.
import { hiragana, pronunciations, romaji, sameSound, withoutReadings } from './kana.js';
import { compareMaths, powers, withoutAround } from './maths.js';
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

/** Without characters that can't be seen, such as those that come with an emoji. */
const visible = (text) => text.replace(/\u00ad|\u200d|\u200e|\u200f|\u20e3|[\ufe00-\ufe0f]/g, '');
/** The same for spellings that mean the same: capitals, full-width letters, spaces and punctuation don't count, and
 *  1,000 is 1000 and 5 kg is 5kg. */
const simple = (text) =>
  powers(visible(text))
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\u2044/g, '/')
    .replace(/(^|[\s(=^])[-\u2212](?=\d)/g, '$1\u2212')
    .replace(/[^\p{L}\p{M}\p{N}'+#%$€£¥=<>^/*\u2212\u221a±×÷≤≥≠∞]+/gu, ' ')
    .replace(/(\d) (?=\d{3}(?!\d)|\p{L}|%)/gu, '$1')
    .trim();
// Where words aren't divided by spaces, or not by everybody.
const DENSE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const SEVERAL = /^(?:\d+ ?\p{L}{1,3} ?){2,}$/u; // 7 h 30 min
/** ...nor do a small word before it, and which kana it is in. */
const loose = (text) => {
  const same = hiragana(text.replace(/^(?:to|an?|the) (?=.)/, ''));
  return DENSE.test(same) || SEVERAL.test(same) ? same.replace(/ /g, '') : same;
};
const PLAIN = { ß: 'ss', œ: 'oe', æ: 'ae', ø: 'o', ł: 'l', đ: 'd', ı: 'i' };
/** Without accents. (Not without every mark: those of か and が, or of Hindi vowels, make another letter.) */
const bare = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7\u0610-\u061a\u064b-\u065f\u0670]/g, '')
    .normalize('NFC')
    .replace(/[ßœæøłđı]/g, (c) => PLAIN[c]);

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

// What a slash belongs to: y/5 and 3b/8, but not siete/7 or 1 h/60 min; and 60 km/h, but not 1人/ひとり.
const OVER = /(?:^|[\s(+*×÷=\u2212-])\d*[a-zα-ω]\/(?=\d+(?![\d.,:]|\s?[\p{L}°]))/iu;
const PER = /\d\s?[a-zµμ]{1,3}\/(?:h|s|min|m|l|ml|dl|kg|g|mol)[²³23]?(?![\p{L}\d])/iu;
const WHOLE = new RegExp(`\\([^()]*\\)(?:\\/(?=\\d))?|（[^（）]*）|\\[[^[\\]]*\\]|\\d[,，/／](?=\\d)|${OVER.source}|${PER.source}`, 'giu');
const BETWEEN = /[·•・;；/／、,，،؛\n]|\s[-–—|]\s|<br\s*\/?>|\sor\s/;
/** The parts of an answer: "がっこう · school". What is in brackets stays whole, "yes (softer, polite)", and so do
 *  numbers, 1,000 or 3/4, y/5 and 60 km/h. */
function partsOf(text) {
  const kept = [];
  return text
    .replace(WHOLE, (m) => `\ue000${kept.push(m) - 1}\ue001`)
    .split(BETWEEN)
    .map((part) => part.replace(/\ue000(\d+)\ue001/g, (_, i) => kept[i]))
    .filter((part) => part.trim());
}
/** What an answer accepts: all of it, any of its parts ("がっこう · school" takes either), and each without what is in
 *  brackets. */
export function accepted(answer) {
  if (answer.length > MOST) return [simple(answer)];
  const out = new Set();
  const add = (text) => {
    // 学校 (がっこう), and 学校[がっこう]
    for (const m of text.matchAll(/[\u3400-\u9fff々][\u3040-\u30ff]{0,9}\s?[(（]([\u3040-\u30ff・、\s]+)[)）]/g)) for (const way of m[1].split(/[・、]/)) out.add(simple(way));
    for (const t of [plainText(text), ...pronunciations(text)]) {
      out.add(simple(t));
      const short = t.replace(/\([^()]*\)|（[^（）]*）|\[[^[\]]*\]/g, '');
      if (short !== t) out.add(simple(short));
      if (short !== t) out.add(simple(t.replace(/[()（）]/g, ''))); // colo(u)r
    }
  };
  add(answer);
  partsOf(answer).forEach(add);
  out.delete('');
  return [...out];
}

/** How good a typed answer is: 'right', 'close' (an accent or a letter off) or 'wrong'. words: 4.2 isn't 4.20. */
export function check(typed, answer, words = false) {
  const text = typed.slice(0, MOST);
  const all = accepted(answer);
  const whole = grade(text, answer, all, words);
  if (whole === RIGHT) return whole;
  // Several meanings, in any order: each has to be one.
  const parts = partsOf(text);
  if (parts.length < 2) return whole;
  const each = parts.map((part) => grade(part, answer, all, words));
  return each.includes(WRONG) ? whole : each.includes(CLOSE) ? CLOSE : RIGHT;
}
/** Whether it is worth the same as a number or a sum, as compareMaths() says. (Of an answer with several
 *  parts, "½ or 0.5", each will do, and what is in brackets after it is a remark.) */
function mathsOf(typed, answer) {
  if (typed.length > MOST || answer.length > MOST) return null;
  const its = plainText(answer);
  const all = new Set([its, its.replace(/\s\([^()]*\p{L}{2}[^()]*\)$/u, ''), ...(BETWEEN.test(its) ? partsOf(its) : [])]);
  const each = [...all].map((part) => compareMaths(typed, part));
  return each.includes(RIGHT) ? RIGHT : each.includes(CLOSE) ? CLOSE : each[0];
}
function grade(typed, answer, all, words) {
  const maths = words ? null : mathsOf(typed, answer);
  if (maths) return maths;
  const mine = simple(typed);
  if (!mine) {
    // (An answer that is only signs, like "?" or "->".)
    const signs = (text) => visible(text).trim().normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-');
    return typed.trim() && signs(typed) === signs(plainText(answer)) ? RIGHT : WRONG;
  }
  if (all.includes(mine)) return RIGHT;
  const easy = loose(mine);
  if (all.some((a) => loose(a) === easy)) return RIGHT;
  if (/^[a-z\u0100-\u017f'\s-]+$/.test(mine.normalize('NFC')) || /^[\w\s'āīūēō-]+$/.test(mine)) {
    const sound = sameSound(mine);
    // (The は of こんにちは is said wa.)
    const said = (a) => [a, a.length > 2 && hiragana(a).replace(/は(?=\s|$)/g, 'わ').replace(/へ(?=\s|$)/g, 'え')];
    if (sound && all.some((a) => said(a).some((kana) => kana && sameSound(romaji(kana) || '') === sound))) return RIGHT;
  }
  const near = bare(easy);
  // (One letter in a word of four, two in nine. A number has to be right, and a kana more or less is another word.)
  if (near.length > MOST) return WRONG;
  const slips = DENSE.test(near) ? Number(near.length > 5) : Math.min(2, Math.floor((near.length + 1) / 5));
  const letters = !/\d/.test(near);
  return all.some((a) => ((b) => b === near || (letters && slips && apart(near, b, slips) <= slips))(bare(loose(a)))) ? CLOSE : WRONG;
}
/** The same for what a card asks. What stands around a gap may be typed with it: "$12.50" or "45 cm²" where the card has the $
 *  or the cm² already. */
export function checkAsk(typed, { question, answer, want }) {
  if (want == null) return check(typed, answer);
  const [before, after = ''] = plainText(question.replace(/\{\{(?:\|[^{}]*)?\}\}/, '\ue002')).split('\ue002');
  const clock = /^\d{1,2}[.:]\d\d$/.test(want) && /^\s?(?:[ap]\.? ?m\b|Uhr\b|o['’]clock)/i.test(after);
  const own = withoutAround(typed, before, after);
  const [whole, part] = [typed, own].map((text) => check(text, want, clock));
  return whole === RIGHT || own === typed ? whole : part === RIGHT || whole === WRONG ? part : whole;
}
/** Whether what was typed is only how the words asked about are read: がっこう, when 学校[がっこう] asks for "school". */
export const isReading = (typed, { question, want }) =>
  want == null && withoutReadings(question) !== question && pronunciations(question).some((way) => check(typed, way) === RIGHT);

// ---- Choosing from four ----------------------------------------------------------------------------------------------

export const CHOICES = 4;
/** What a card's answer reads like on a button. */
export const choiceText = (ask) => ask.want ?? ask.answer;

const kind = (text) => (/[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? 'j' : /[\uac00-\ud7af]/.test(text) ? 'k' : /\d/.test(text) ? 'n' : 'l') + (/!\[/.test(text) ? 'p' : '');

/** Whether one of two texts would do for the other: "big" and "big, fat". */
const alike = (a, b) => check(plainText(a), b) === RIGHT || check(plainText(b), a) === RIGHT;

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
    scored.push([(topicOf(a) === topic ? 0 : 1) + (kind(t) === like ? 0 : 1.5) + long + chance(`${seed} ${a.id}`) * 0.8, t, a]);
  }
  scored.sort((a, b) => a[0] - b[0]);
  const wrong = [];
  for (const [, t, a] of scored) {
    const key = simple(plainText(t)) || t;
    if (right.has(key) || alike(t, text) || (a.want == null && alike(a.question, ask.question))) continue;
    right.add(key);
    wrong.push({ text: t, right: false });
    if (wrong.length === CHOICES - 1) break;
  }
  if (!wrong.length) return null;
  return [...wrong, { text, right: true }].map((c) => [chance(`${seed} ${c.text}`), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
}
