// Numbers and sums as typed answers: 12.5 is 12.50, 6/8 is 3/4 in another form, 3+5n is 5n + 3. This says when two
// texts are worth the same; everything else is for answers.js to judge as words. Pure, tested in maths.test.js.

const MOST = 60; // characters: nobody types a longer number

// ---- One way of writing ----------------------------------------------------------------------------------------------

const RAISED = '⁰¹²³⁴-⁹';
const FRACTIONS = new RegExp(`(\\d)(?=[¼-¾⅐-⅞]|[${RAISED}]+\u2044)`, 'g');
const POWERS = new RegExp(`(\\d\\)?|\\)|\\p{L}(?=⁻)) ?([⁻⁺]?[${RAISED}]+)(?![${RAISED}⁺⁻\u2044])`, 'gu');
/** Powers, which plain characters would make part of the number: 5² is 5^2 and 10⁻³ is 10^-3. (x² is x2, and so is cm².) */
export const powers = (text) => text.replace(POWERS, '$1^$2').replace(/\^\(([+-]?\d+)\)/g, '^$1');

const WORDS = {
  '°': 'deg degs degree degrees º ˚',
  '%': 'percent pct',
  l: 'litre litres liter liters',
  ml: 'millilitre millilitres milliliter milliliters',
  g: 'gram grams',
  kg: 'kgs kilogram kilograms',
  mm: 'millimetre millimetres millimeter millimeters',
  cm: 'cms centimetre centimetres centimeter centimeters',
  m: 'metre metres meter meters',
  km: 'kms kilometre kilometres kilometer kilometers',
  h: 'hr hrs hour hours',
  min: 'mins minute minutes',
  s: 'sec secs second seconds',
  years: 'year yr yrs',
  π: 'pi',
  $: 'dollar dollars',
};
const SAME = new Map(Object.entries(WORDS).flatMap(([unit, words]) => words.split(' ').map((word) => [word, unit])));

/** Full-width, raised and lowered characters as ordinary ones: ³⁄₄ and ¾ are 3/4, 2¾ is 2 3/4, cm² and cm^2 are cm2, and there
 *  is one minus. */
export const plain = (text) =>
  powers(text.replace(FRACTIONS, '$1 ').replace(/[º˚]/g, '°'))
    .normalize('NFKC')
    .replace(/\u2044/g, '/')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .toLowerCase()
    .replace(/(\p{L})\^(?=\d)/gu, '$1')
    .replace(/(^|[\s\d])([ap])\.? ?m\b\.?/g, '$1$2m')
    .replace(/per cent/g, 'percent')
    .replace(/(sq(?:uare)?|cu(?:bic)?)\.? ([mck]?m)(?!\p{L})/gu, (_, power, unit) => unit + (power[0] === 's' ? 2 : 3))
    .replace(/\s+/g, ' ')
    .trim();

const PART = /π|\p{L}[\p{L}\p{M}'’]*[23]?(?:\/\p{L}+[23]?)*|\d+|[^\s\d\p{L}]/gu;
/** The words, numbers and signs of a text, as [text, from, to]; units by their short names. */
const partsOf = (text) => [...text.matchAll(PART)].map((m) => [SAME.get(m[0]) || m[0], m.index, m.index + m[0].length]);

/**
 * What was typed without what stands around the gap on the card, so "$12.50" is 12.50 where the $ is there already, and
 * "45 cm2" is 45 before cm². The same text when nothing of it does.
 */
export function withoutAround(typed, before, after) {
  if (typed.length > MOST) return typed;
  const [left, right] = [partsOf(plain(before.slice(-200))), partsOf(plain(after.slice(0, 200)))];
  let text = plain(typed).replace(/(\S)[.,;!?]+$/, '$1');
  if (left.at(-1)?.[0] === '$') text = text.replace(/^s\$/, '$'); // S$5
  const parts = partsOf(text);
  const same = (a, b) => a.length && a.every(([word], i) => word === b[i]?.[0]);
  let from = 0;
  let to = parts.length;
  // (A dash before the gap isn't its minus, unless it is right there.)
  const dash = left.at(-1)?.[0] === '-' && /\s$/.test(before);
  for (let i = dash ? 2 : 1; i < parts.length; i++) if (same(parts.slice(0, i), left.slice(-i))) from = i;
  for (let i = parts.length - 1; i > from; i--) if (same(parts.slice(i), right)) to = i;
  // (5 dollars after a $, and $5 before the word.)
  if (to === parts.length && parts.at(-1)?.[0] === '$' && left.at(-1)?.[0] === '$') to--;
  if (!from && parts[0]?.[0] === '$' && right[0]?.[0] === '$') from = 1;
  if (from >= to || (!from && to === parts.length)) return typed;
  return text.slice(parts[from][1], parts[to - 1][2]);
}

// ---- Numbers ---------------------------------------------------------------------------------------------------------

const GROUPED = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$|^[1-9]\d{0,2}(?: \d{3})+(?:\.\d+)?$/;
const POINTED = /^[1-9]\d{0,2}(?:(?:\.\d{3}){2,}|\.000)$/;
const FRACTION = /^(?:(\d+) )?(\d+) ?\/ ?(\d+)$/;
/** What the digits of a number come to, as { top, bottom, form }, or null: 1,250.5 and 1 250.5, 1.000.000, 0,5 and .5,
 *  2 3/4. (A single point is a decimal point. A comma parts groups of three digits, else it is one, too.) */
function valueOf(text) {
  const f = FRACTION.exec(text);
  if (f) {
    const [whole, top, bottom] = [f[1] || 0, f[2], f[3]].map(BigInt);
    return bottom ? { top: whole * bottom + top, bottom, form: f[1] ? 'mixed' : 'fraction' } : null;
  }
  const s = GROUPED.test(text) ? text.replace(/[, ]/g, '') : POINTED.test(text) ? text.replace(/\./g, '') : text.replace(/^(\d+),(\d+)$/, '$1.$2');
  // (007 is a name.)
  const m = /^(0|[1-9]\d*)?(?:\.(\d+))?$/.exec(s);
  if (!m || (m[1] == null && m[2] == null)) return null;
  const after = m[2] || '';
  return { top: BigInt((m[1] || '0') + after), bottom: 10n ** BigInt(after.length), form: 'decimal' };
}

const MONEY = /^(?:\p{L}{0,3}\p{Sc}|rm|rs|chf|sgd|usd|eur|gbp)?$/u;
const CLOCK = /^(?:[ap]m|uhr|o'clock|mmhg)$/;
/** A number with its unit, "$12.50", "-3 cm²" or "45%": its value, `unit` and `digits`, or null. */
function amount(text) {
  const m = /^(-?)([^\d\s.,/()+*=^-]{0,4}) ?(-?)(\.?\d(?:[\d., /]*\d)?)(?: ?([^\d\s./()+*=^-][^\d()+*=^]*[23]?))?$/u.exec(text);
  const unit = m?.[5]?.trim().replace(/\.$/, '') || '';
  // (v1.10 isn't v1.1, 4.20 pm isn't 4.2 pm, and 120/80 mmHg is no fraction.)
  if (!m || !MONEY.test(m[2]) || CLOCK.test(unit)) return null;
  const value = valueOf(m[4]);
  const units = [m[2], ...partsOf(unit).map(([word]) => word)].filter(Boolean);
  // (5 € is €5.)
  return value && { ...value, top: m[1] || m[3] ? -value.top : value.top, unit: units.join(' '), digits: m[4] };
}

const ONE = /^[1-9]\d{0,2}[.,]\d{3}$/;
function compareNumbers(typed, answer) {
  // (3.10. is a day in October, not in January. In a number that was typed the full stop ends it, as phones do.)
  const a = /\d\.\d+\.$/.test(answer) ? null : amount(answer);
  const t = a && amount(typed.replace(/([\d\p{L}%°])\.$/u, '$1'));
  if (!t || t.unit !== a.unit) return null;
  const [mine, its] = [t.top * a.bottom, a.top * t.bottom];
  if (mine === its) {
    if (t.form === a.form && (a.form === 'decimal' || t.bottom === a.bottom)) return 'right';
    // (3/3 is a day in March, or a beat, and 10/1 a day, too.)
    return a.form === 'fraction' && (a.top === a.bottom || a.bottom === 1n) ? null : 'close';
  }
  if (a.form !== 'decimal' || t.form !== 'decimal' || a.digits.replace(',', '.') === t.digits.replace(',', '.')) return null;
  // 8848 for 8.848 is the same number in German, and a wrong one in English: that is for the person to say.
  const bare = (s) => s.replace(/[., ]/g, '');
  const same = bare(a.digits) === bare(t.digits) && (ONE.test(a.digits) || ONE.test(t.digits));
  return same && (mine === its * 1000n || its === mine * 1000n) ? 'close' : null;
}

// ---- Sums ------------------------------------------------------------------------------------------------------------

const LETTER = 'a-zα-ω';
const re = (source, flags = 'g') => new RegExp(source.replace(/L/g, LETTER), flags);
const TIMES_X = re('([\\dL)]) ?x ?(?=[\\dL(])'); // 12 x b
const COEFFICIENT = re('(\\d+)/(\\d+) ?[* ] ?([L]+)(?![L\\d^(])'); // 3/4 n
const SWAPPED = re('(^|[-+*/(])([L])\\*(\\d+)(?![\\d.^L(])'); // b*12
const WHOLE = /^\(([^()]*(?:\([^()]*\)[^()]*)*)\)$/;
const ALONE = re('(^|[-+*(])\\(([^()+-]*)\\)(?=$|[-+*/)])'); // (3b)/8
const LAST = /(^|[-+(])\(([^()+-]*)\)(?=$|[-+)])/g; // 30-(a/3)

/** A sum or an equation, "5n + 3", "(p − 6)/4" or "y = mx + c", always written the same way, or null for other texts.
 *  x: whether the letter x is a number in it, not the times sign. */
function sum(text, x) {
  let s = text
    .replace(/[.,;!?]+$/, '')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/ ?[×·⋅∙] ?/g, '*')
    .replace(/÷/g, '/')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(re('pi(?![L])'), 'π');
  s = (x ? s.replace(/(\d) x (?=[\d(])/g, '$1*') : s.replace(TIMES_X, '$1*').replace(TIMES_X, '$1*')).replace(re('([L)]) ?(\\d)'), '$1^$2');
  if (!re('^[\\dL.+\\-*/^=<>≤≥√() ]+$', '').test(s) || /\d \d/.test(s) || !re('[\\dL]', '').test(s)) return null;
  s = s.replace(COEFFICIENT, '$1$3/$2').replace(/ /g, '').replace(SWAPPED, '$1$3$2').replace(re('(\\d)\\*(?=[L(])'), '$1');
  s = s.replace(ALONE, '$1$2').replace(LAST, '$1$2');
  if (/.[-+*/=]/.test(s)) s = s.replace(re('(^|[-+*/(=])1(?=[L](?![L\\d]))'), '$1');
  const sides = s.split(/([=<>≤≥])/);
  const out = sides.map((side, i) => (i % 2 ? side : ordered(side.replace(WHOLE, '$1'))));
  // (6 = n is n = 6.)
  if (re('^[-\\d./]+=[L]$', '').test(s)) out.reverse();
  return out.join('');
}
/** Its terms in one order: 3+5n is 5n+3. Only in arithmetic, where a term is a number or has one before its letter: 24-12 may
 *  be a date, c-e-g are notes, and s+o+v is the order of a sentence. */
function ordered(s) {
  if (!re('[L]', '').test(s) || !re('(^|[^L\\d.^])\\d', '').test(s) || re('(^|[^L\\d])[L]{2}|[L]{4}', '').test(s)) return s;
  const terms = [];
  let depth = 0;
  let from = 0;
  for (let i = 1; i <= s.length; i++) {
    depth += { '(': 1, ')': -1 }[s[i - 1]] || 0;
    if (i < s.length && (depth || !/[+-]/.test(s[i]) || /[*/^+-]/.test(s[i - 1]))) continue;
    terms.push(s.slice(from, i));
    from = i;
  }
  return terms
    .map((term) => (/^[+-]/.test(term) ? term : `+${term}`).replace(/\(([^()]*)\)/g, (_, inside) => `(${ordered(inside)})`))
    .sort()
    .join('');
}

const SIGN = /[\dπ+\-*/^=<>≤≥×·⋅∙÷]/;
function compareSums(typed, answer) {
  if (!SIGN.test(answer)) return null; // (words: every day isn't everyday)
  // The x of "3x + 2" is a letter, that of "3 x 4" isn't.
  const x = /x/.test(answer.replace(/\d ?x ?(?=\d)/g, ''));
  const a = sum(answer, x);
  const t = a && sum(typed, x);
  if (!t) return null;
  if (t === a) return 'right';
  // (As words these would be the same, but s + 157/3 isn't (s + 157)/3.)
  const [mine, its] = [typed, answer].map((s) => s.replace(/[() ]/g, ''));
  return mine === its && [typed, answer].some((s) => MATTERS.test(s)) ? 'wrong' : null;
}
// A sum in brackets with something to do to all of it: 2(x + 3), (a + 1)/3. (Not Fe(3+), or WWI (1914-1918).)
const SUM = '\\([^()]*[\\dL)] ?[+-] ?[\\dL(][^()]*\\)';
const MATTERS = re(`(?:[*/^×÷·-] ?|(?:^|[^L])[\\dL)])${SUM}|${SUM} ?[*/^×÷·]`, '');

// (a = b says nothing about b.)
const NAMED = /^(\p{L}) ?= ?(?=\d$|\S[^=]+$)/u;
/** Compares a typed number or sum to the answer: 'right' when it says the same, 'close' when it is worth the same in another
 *  form (6/8 or 0.75 for 3/4), 'wrong' when only the brackets of a sum are missing, and null for everything else. */
export function compareMaths(typed, answer) {
  if (typed.length > MOST || answer.length > MOST) return null;
  let [t, a] = [plain(typed).replace(/^= ?(?=[\d\p{L}(.√-]|\p{Sc})/u, ''), plain(answer)];
  if (compareSums(t, a) === 'right') return 'right';
  // ("6" says it for "n = 6", and the other way round.)
  const [mine, its] = [NAMED.exec(t)?.[1], NAMED.exec(a)?.[1]];
  if (!mine !== !its || mine === its) [t, a] = [t, a].map((s) => s.replace(NAMED, ''));
  return t && t === a ? 'right' : compareNumbers(t, a) || compareSums(t, a);
}
