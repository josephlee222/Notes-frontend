// Numbers as people write them in a table ("$4.50", "1,200", "12 %", "3.5 kg", "2026-12-30") and the other way round.
// A value is { n, unit, places, fixed, least }: n is the number, unit what stands before and after it, places how many decimals
// it has, fixed whether they all show ("4.50") or only the ones that are needed, and least how many show at least: what comes
// of prices written like 4.50 has two decimals as well.

import { alike, CODES, DATE, isMoney, isPlain, isPointed, isWhole, largeAt, NONE, PERCENT, powerOf, SIGNS, spanOf, unitOf } from './units.js';

export const number = (n, { unit = NONE, places = null, fixed = false, least = 0 } = {}) => ({ n: tidy(n), unit, places, fixed, least });
/** (Times and divided by leave no dust worth wiping, and 100 / 3 * 3 has to be 100 again.) */
const raw = (n, more) => ({ ...number(0, more), n });
export const leastOf = (values) => values.reduce((most, v) => Math.max(most, v.least || 0), 0);

/** Without the dust that adding binary fractions leaves: 0.1 + 0.2 is 0.3. */
export const tidy = (n) => (Number.isFinite(n) && !Number.isInteger(n) ? Number(n.toPrecision(14)) : n);

/** Full width letters, digits and signs (Japanese, Chinese keyboards) and the typographic ones a phone puts in, one for one. */
export const halfWidth = (text) =>
  text.replace(/[\uffe1\uffe5\uffe6\uff01-\uff5e\u3000\u00a0\u2212\u2012\u2013\u00d7\u22c5\u00f7\u201c\u201d\u201e\u3001]/g, (c) => {
    const code = c.charCodeAt(0);
    if (code >= 0xff01 && code <= 0xff5e) return String.fromCharCode(code - 0xfee0);
    return { '\uffe1': '£', '\uffe5': '¥', '\uffe6': '₩', '\u3000': ' ', '\u00a0': ' ', '\u00d7': '*', '\u22c5': '*', '\u00f7': '/', '\u201c': '"', '\u201d': '"', '\u201e': '"', '\u3001': ',' }[c] || '-';
  });

const DIGITS = [
  String.raw`\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d+)?`, // 1,234.50 (and 1,00,000)
  String.raw`\d{1,3}(?:\.\d{3})+,\d+`, // 1.234,50
  String.raw`\d{1,3}(?:\.\d{3}){2,}(?![.\d])`, // 1.250.000
  String.raw`\d{1,3}(?:[ '’\u202f]\d{3})+(?:[.,]\d+)?`, // 1 234,50
  String.raw`\d+(?:[.,]\d+)?`, // 12.5 and 12,5
  String.raw`\.\d+`,
].join('|');
const NUMBER = new RegExp(String.raw`^([-+]?)\s?((?:[A-Z]{0,3}[${SIGNS}]|(?:${CODES})(?=[\s\d]))\s?)?([-+]?)(${DIGITS})((?:[kKM](?=\s?(?:[${SIGNS}]|${CODES})))?\s?(?:%|[${SIGNS}]|${CODES}|[\p{L}°µ\u2103\u2109\u3380-\u33df][\p{L}\p{M}°µ²³/]{0,19}))?$`, 'u');
// (In a formula nothing with more parts than 1.250.000: 192.168.100.200 is a computer's address.)
const FIRST = new RegExp(`^(?:${DIGITS.replace('{2,}', '{2}')})(?!\\d)`, 'u');
const POINTED = /^\d{1,3}(?:\.\d{3}){2,}$/;
const DAY = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;

const JOINED = /^\d[\d,]*(?:\.\d+)?\s?(?:[十百千]?[億亿万萬]|千)(?![克米])(?:\s?\d[\d,]*\s?(?:[十百千]?[万萬]|千)(?![克米]))*(?:\s?\d[\d,]{2,}(?![\d.,]))?(?!\s?[\d十百千万萬億亿])/;
/** The number at the start of a text that says it in parts, 12万5000 and 3億5千万: { words, n }, or null. */
export function joinedAt(text) {
  const words = JOINED.exec(text)?.[0];
  const parts = words && [...words.matchAll(/(\d[\d,]*(?:\.\d+)?)\s?([十百千万萬億亿]*)/g)].map(([, n, signs]) => [Number(n.replace(/,/g, '')), 10 ** powerOf(signs)]);
  // (Each part is smaller than what the one before counts by, or it isn't one.)
  if (!parts || parts.length < 2 || parts.some(([n, by], i) => i && n * by >= parts[i - 1][1])) return null;
  return { words, n: parts.reduce((sum, [n, by]) => sum + n * by, 0) };
}
/** The number a text says, as a value, or null when it says something else. */
export function readNumber(text) {
  if (!text || text.length > 40) return null;
  const s = halfWidth(text).trim();
  const day = DAY.exec(s);
  if (day) return readDay(day);
  // (In a book of accounts what is between brackets is below zero.)
  const inside = /^\(([^()+-]*)\)$/.exec(s);
  const m = NUMBER.exec((inside ? inside[1] : s).replace(/\d.*/, (rest) => ((at) => (at ? at.n + rest.slice(at.words.length) : rest))(joinedAt(rest))));
  if (!m) return null;
  const [, sign = '', before = '', sign2, digits, tail = ''] = m;
  // (1st, 2nd and 3rd count nothing.)
  if ((sign && sign2) || /^(?:st|nd|rd|th)$/i.test(tail)) return null;
  const n = plainDigits(digits);
  // 007 is a name for something, and so is a number too long to count with.
  if (/^0\d/.test(n) || n.replace(/\D/g, '').length > 15) return null;
  const large = largeAt(tail);
  const unit = unitOf(before, large ? tail.slice(large.length) : tail);
  if (POINTED.test(digits) && digits.length > 11 && !isMoney(unit)) return null; // (a computer's address)
  const v = grown({ n: Number(n), unit, places: (n.split('.')[1] || '').length, fixed: true }, digits, large);
  if (inside || sign === '-' || sign2 === '-') v.n = -v.n;
  if (unit === PERCENT) v.n = tidy(v.n / 100);
  return v;
}
/** The value with what comes of its unit: 1.200 € is 1200, for money has no three decimals, and 3万 is 30,000. digits: how it was written. */
export function grown(v, digits, large) {
  const power = large ? large.power : /^[1-9]\d{0,2}\.\d{3}$/.test(digits) && isPointed(v.unit) ? 3 : 0;
  return power ? { ...v, n: tidy(v.n * 10 ** power), places: Math.max(0, v.places - power) } : v;
}
/** The number at the start of a text, also with its thousands apart or a decimal comma: { words, n, places }, or null. */
export function numberAt(text) {
  const joined = joinedAt(text);
  if (joined) return { ...joined, places: 0 };
  const words = FIRST.exec(text)?.[0];
  if (!words) return null;
  const n = plainDigits(words);
  return { words, n: Number(n), places: (n.split('.')[1] || '').length };
}
/** "1.234,50" -> "1234.50" */
function plainDigits(digits) {
  const last = Math.max(digits.lastIndexOf(','), digits.lastIndexOf('.'));
  if (last < 0) return digits.replace(/\D/g, '');
  const sign = digits[last];
  const after = digits.slice(last + 1);
  if (POINTED.test(digits)) return digits.replace(/\D/g, '');
  // A comma before three digits (or several of them) sets thousands apart; anything else is where the decimals start.
  const decimals = !(sign === ',' && (digits.indexOf(',') !== last || (after.length === 3 && last > 0 && last < 4 && digits[0] !== '0' && !/[. '’\u202f]/.test(digits))));
  if (!decimals) return digits.replace(/\D/g, '');
  return `${digits.slice(0, last).replace(/\D/g, '') || '0'}.${after}`;
}
function readDay([, y, m, d]) {
  const time = Date.UTC(+y, +m - 1, +d);
  const at = new Date(time);
  return at.getUTCMonth() === +m - 1 && at.getUTCDate() === +d ? { n: time / 86400000, unit: DATE, places: 0, fixed: true } : null;
}
/** Today, where the person is. */
export function today(now = new Date()) {
  return { n: Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000, unit: DATE, places: 0, fixed: true };
}

/** Round halves away from zero, also the ones a binary fraction puts a hair below: 1.005 is 1.01. */
export function round(n, places = 0) {
  if (Number.isInteger(n) && places >= 0) return n;
  const by = 10 ** places;
  const up = Math.round(Math.abs(n) * by * (1 + 4 * Number.EPSILON)) / by;
  return Number.isFinite(up) ? tidy(n < 0 ? -up : up) : n;
}

/** How many decimals a value shows. The result of a division, say, has no number of its own: four digits tell enough, and
 *  two decimals at least. */
export function placesOf({ n, unit, places, least = 0 }) {
  const shown = unit === PERCENT ? n * 100 : n;
  if (Math.abs(shown) >= 1e21) return least; // (toFixed() has no digits for them)
  const size = shown ? Math.floor(Math.log10(Math.abs(shown))) : 0;
  const most = places ?? Math.min(8, Math.max(2, 3 - size));
  const text = round(shown, most).toFixed(most);
  return Math.max(least, text.includes('.') ? text.replace(/0+$/, '').split('.')[1].length : 0);
}
let locale;
const formats = new Map();
/** The language numbers are written in. */
export function writeIn(tag) {
  locale = tag;
  formats.clear();
}
function digits(n, least, most) {
  const key = `${least} ${most}`;
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(locale, { minimumFractionDigits: least, maximumFractionDigits: most }));
  return formats.get(key).format(n);
}

/** A value in words: "$1,234.50", "12%". places: how many decimals to show, for numbers under each other. */
export function writeNumber(value, places) {
  const { n, unit, fixed } = value;
  if (unit.date) return Number.isFinite(n) && Math.abs(n) < 1e8 ? new Date(Math.round(n) * 86400000).toISOString().slice(0, 10) : String(n);
  if (!Number.isFinite(n)) return String(n);
  let most = places ?? (fixed && value.places != null ? value.places : placesOf(value));
  // (An amount of money has no decimals or two.)
  if (places == null && isMoney(unit) && most === 1) most = 2;
  most = Math.min(most, 12);
  const shown = round(unit === PERCENT ? n * 100 : n, most);
  return `${shown < 0 ? '−' : ''}${unit.before}${digits(Math.abs(shown), most, most)}${unit.after}`;
}

// ---- Calculating with units: $4.50 times 3 is $13.50, and $9 divided by $3 is 3. --------------------------------------

const most = (a, b) => (a.places == null || b.places == null ? null : Math.max(a.places, b.places));
/** An amount worked out from `from`: cents when that had them or when they are needed, and nothing smaller. */
export function money(v, from) {
  if (!isMoney(v.unit)) return v;
  const own = from.places ?? 2;
  if (own > 0) return { ...v, places: Math.max(2, own), fixed: true };
  const most = isWhole(v.unit, /^zh/.test(locale)) ? 0 : 2;
  return { ...v, places: Math.min(v.places ?? most, most) };
}

/** A day some days, weeks, months or years on; NaN for anything else. (A month after January 31 is the last day of February.) */
function later(date, { n, unit }, sign) {
  const { days, months } = spanOf(unit);
  if (days) return date.n + sign * n * days;
  const count = Math.round(n * months);
  if (!months || Math.abs(n * months - count) > 1e-9) return NaN; // (half a month is no number of days)
  const from = new Date(date.n * 86400000);
  const [y, m] = [from.getUTCFullYear(), from.getUTCMonth() + sign * count];
  return Date.UTC(y, m, Math.min(from.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) / 86400000;
}
/** (NaN when the two don't go together: $ and kg, or a day and hours.) */
export function add(a, b, sign = 1) {
  // Adding 9% to something makes it 9% more.
  if (b.unit === PERCENT && a.unit !== PERCENT && !a.unit.date) return times(a, number(1 + sign * b.n, { places: b.places == null ? null : b.places + 2 }));
  if (a.unit.date && b.unit.date) return number(sign < 0 ? a.n - b.n : NaN, { places: 0 });
  if (a.unit.date) return { ...a, n: later(a, b, sign) };
  if (b.unit.date) return { ...b, n: sign < 0 ? NaN : later(b, a, 1) };
  const same = alike([a, b]);
  if (!same) return number(NaN);
  const [x, y] = same;
  return number(x.n + sign * y.n, { unit: isPlain(x.unit) ? y.unit : x.unit, places: most(x, y), fixed: x.fixed && y.fixed, least: leastOf([x, y]) });
}
export function times(a, b) {
  // (A share of something is that kind of thing, and the price of 2 kg is money; metres times hours are neither.)
  const unit = a.unit === PERCENT || a.unit.date ? b.unit : isPlain(b.unit) || b.unit === PERCENT ? a.unit : isPlain(a.unit) ? b.unit : isMoney(a.unit) === isMoney(b.unit) ? NONE : isMoney(a.unit) ? a.unit : b.unit;
  const parts = (v) => (v.places == null ? null : v.places + (v.unit === PERCENT ? 2 : 0));
  const places = parts(a) == null || parts(b) == null ? null : Math.min(8, parts(a) + parts(b));
  return money(raw(a.n * b.n, { unit: unit.date ? NONE : unit, places: unit === PERCENT && places != null ? Math.max(0, places - 2) : places, least: leastOf([a, b]) }), unit === a.unit ? a : b);
}
export function over(a, b) {
  // ($9 / $3 is 3, and so is 90 min / 30 min; 2 h / 30 min is 4, and $9 / 3 kg is $3.)
  const same = !isPlain(a.unit) && !isPlain(b.unit) && alike([a, b]);
  if (same) return raw(same[0].n / same[1].n, { least: a.least });
  const unit = a.unit.date || (!isPlain(b.unit) && b.unit !== PERCENT && !(isMoney(a.unit) && !isMoney(b.unit))) ? NONE : a.unit;
  return money(raw(a.n / b.n, { unit, least: a.least }), a);
}
