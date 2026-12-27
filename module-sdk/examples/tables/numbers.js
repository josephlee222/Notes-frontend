// Numbers as people write them in a table ("$4.50", "1,200", "12 %", "3.5 kg", "2026-12-30") and the other way round.
// A value is { n, unit, places, fixed, least }: n is the number, unit what stands before and after it, places how many decimals
// it has, fixed whether they all show ("4.50") or only the ones that are needed, and least how many show at least: what comes
// of prices written like 4.50 has two decimals as well.

export const NONE = Object.freeze({ before: '', after: '' });
/** 12% is 0.12 with this unit. */
export const PERCENT = Object.freeze({ before: '', after: '%' });
/** A day: n counts them, from 1970. */
export const DATE = Object.freeze({ before: '', after: '', date: true });

export const isPlain = (unit) => unit === NONE;
// ("1 day" and "2 days" count the same; metres, m, and milliseconds, ms, don't.)
const one = (after) => after.trim().replace(/(\p{L}{2})s$/u, '$1');
export const sameUnit = (a, b) => a === b || (a.before === b.before && one(a.after) === one(b.after) && !a.date === !b.date);
/** The unit for what is made of both, when they are the same: days, rather than day. */
const either = (a, b) => (b.after.trim().length > a.after.trim().length ? b : a);

const units = new Map();
/** The same object for the same unit. */
export function unitOf(before = '', after = '') {
  if (!before && !after) return NONE;
  if (!before && /^\s*%$/.test(after)) return PERCENT;
  const key = `${before}\n${after}`;
  if (!units.has(key)) units.set(key, Object.freeze({ before, after }));
  return units.get(key);
}
export const number = (n, { unit = NONE, places = null, fixed = false, least = 0 } = {}) => ({ n: tidy(n), unit, places, fixed, least });
export const leastOf = (values) => values.reduce((most, v) => Math.max(most, v.least || 0), 0);

/** Without the dust that adding binary fractions leaves: 0.1 + 0.2 is 0.3. */
export const tidy = (n) => (Number.isFinite(n) && !Number.isInteger(n) ? Number(n.toPrecision(14)) : n);

/** Full width letters, digits and signs (Japanese, Chinese keyboards) and the typographic ones a phone puts in, one for one. */
export const halfWidth = (text) =>
  text.replace(/[\uff01-\uff5e\u3000\u00a0\u2212\u2012\u2013\u00d7\u22c5\u00f7\u201c\u201d\u201e\u3001]/g, (c) => {
    const code = c.charCodeAt(0);
    if (code >= 0xff01 && code <= 0xff5e) return String.fromCharCode(code - 0xfee0);
    return { '\u3000': ' ', '\u00a0': ' ', '\u00d7': '*', '\u22c5': '*', '\u00f7': '/', '\u201c': '"', '\u201d': '"', '\u201e': '"', '\u3001': ',' }[c] || '-';
  });

/** Signs of money. */
export const SIGNS = '$€£¥₩₹₽₺₫฿₱₪₴';
const CODES = 'AED|AUD|BRL|CAD|CHF|CNY|CZK|DKK|EUR|GBP|HKD|HUF|IDR|ILS|INR|JPY|KRW|MXN|MYR|NOK|NZD|PHP|PLN|RMB|RUB|SEK|SGD|THB|TRY|TWD|USD|VND|ZAR|RM|Rp|kr|Fr';
const DIGITS = [
  String.raw`\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d+)?`, // 1,234.50 (and 1,00,000)
  String.raw`\d{1,3}(?:\.\d{3})+,\d+`, // 1.234,50
  String.raw`\d{1,3}(?:[ '’\u202f]\d{3})+(?:[.,]\d+)?`, // 1 234,50
  String.raw`\d+(?:[.,]\d+)?`, // 12.5 and 12,5
  String.raw`\.\d+`,
].join('|');
const NUMBER = new RegExp(String.raw`^([-+]?)\s?((?:[A-Z]{0,3}[${SIGNS}]|(?:${CODES})(?=[\s\d]))\s?)?([-+]?)(${DIGITS})(\s?(?:%|[${SIGNS}]|[\p{L}°µ][\p{L}°µ²³/]{0,7}))?$`, 'u');
const FIRST = new RegExp(`^(?:${DIGITS})(?!\\d)`, 'u');
const DAY = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;

/** The number a text says, as a value, or null when it says something else. */
export function readNumber(text) {
  if (!text || text.length > 40) return null;
  const s = halfWidth(text).trim();
  const day = DAY.exec(s);
  if (day) return readDay(day);
  const m = NUMBER.exec(s);
  if (!m) return null;
  const [, sign, before = '', sign2, digits, after = ''] = m;
  // (1st, 2nd and 3rd count nothing.)
  if ((sign && sign2) || /^(?:st|nd|rd|th)$/i.test(after)) return null;
  const n = plainDigits(digits);
  // 007 is a name for something, and so is a number too long to count with.
  if (/^0\d/.test(n) || n.replace(/\D/g, '').length > 15) return null;
  const unit = unitOf(before, after);
  const places = (n.split('.')[1] || '').length;
  const value = (sign === '-' || sign2 === '-' ? -1 : 1) * Number(n);
  return { n: unit === PERCENT ? tidy(value / 100) : value, unit, places, fixed: true };
}
/** The number at the start of a text, also with its thousands apart or a decimal comma: { words, n, places }, or null. */
export function numberAt(text) {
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
  const size = shown ? Math.floor(Math.log10(Math.abs(shown))) : 0;
  const most = places ?? Math.min(8, Math.max(2, 3 - size));
  const text = round(shown, most).toFixed(most);
  return Math.max(least, text.includes('.') ? text.replace(/0+$/, '').split('.')[1].length : 0);
}
const isMoney = ({ before, after }) => !!before || /^\s?[$€£¥₩₹₽₺₫฿₱₪₴円元]$/.test(after);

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
// Money that has no small change. (¥ is yen, but yuan for who writes Chinese.)
const WHOLE = /[₩₫円]|JPY|KRW|VND|IDR|HUF|Rp/;
const isWhole = ({ before, after }) => WHOLE.test(before + after) || (/¥/.test(before + after) && !/^zh/.test(locale));
/** An amount worked out from `from`: cents when that had them or when they are needed, and nothing smaller. */
export function money(v, from) {
  if (!isMoney(v.unit)) return v;
  const own = from.places ?? 2;
  if (own > 0) return { ...v, places: Math.max(2, own), fixed: true };
  const most = isWhole(v.unit) ? 0 : 2;
  return { ...v, places: Math.min(v.places ?? most, most) };
}

export function add(a, b, sign = 1) {
  // Adding 9% to something makes it 9% more.
  if (b.unit === PERCENT && a.unit !== PERCENT && !a.unit.date) return times(a, number(1 + sign * b.n, { places: b.places == null ? null : b.places + 2 }));
  const n = a.n + sign * b.n;
  if (a.unit.date && b.unit.date) return number(n, { places: 0 });
  const unit = a.unit.date || b.unit.date ? DATE : isPlain(a.unit) ? b.unit : isPlain(b.unit) ? a.unit : sameUnit(a.unit, b.unit) ? either(a.unit, b.unit) : NONE;
  return number(n, { unit, places: most(a, b), fixed: a.fixed && b.fixed, least: leastOf([a, b]) });
}
export function times(a, b) {
  // (A share of something is that kind of thing; two different things, like metres and hours, are neither.)
  const unit = a.unit === PERCENT || a.unit.date ? b.unit : isPlain(b.unit) || b.unit === PERCENT ? a.unit : isPlain(a.unit) ? b.unit : NONE;
  const parts = (v) => (v.places == null ? null : v.places + (v.unit === PERCENT ? 2 : 0));
  const places = parts(a) == null || parts(b) == null ? null : Math.min(8, parts(a) + parts(b));
  return money(number(a.n * b.n, { unit: unit.date ? NONE : unit, places: unit === PERCENT && places != null ? Math.max(0, places - 2) : places, least: leastOf([a, b]) }), unit === a.unit ? a : b);
}
export function over(a, b) {
  const unit = a.unit.date || sameUnit(a.unit, b.unit) || (!isPlain(b.unit) && b.unit !== PERCENT) ? NONE : a.unit;
  return money(number(a.n / b.n, { unit, least: a.least }), a);
}
/** The unit several values have in common, for their sum or average; one without a unit goes along with the others. */
export function shared(values) {
  let unit = NONE;
  for (const v of values) {
    if (isPlain(v.unit)) continue;
    if (isPlain(unit)) unit = v.unit;
    else if (!sameUnit(unit, v.unit)) return NONE;
    else unit = either(unit, v.unit);
  }
  return unit;
}
