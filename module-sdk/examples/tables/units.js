// What stands before and after a number: "$", "kg", "days", "%". Which of them are the same, which are money, and which can be
// turned into each other (minutes and hours, grams and kilograms). A new measure or currency goes in the tables here.

export const NONE = Object.freeze({ before: '', after: '' });
/** 12% is 0.12 with this unit. */
export const PERCENT = Object.freeze({ before: '', after: '%' });
/** A day: n counts them, from 1970. */
export const DATE = Object.freeze({ before: '', after: '', date: true });
export const isPlain = (unit) => unit === NONE;

const units = new Map();
/** The same object for the same unit. */
export function unitOf(before = '', after = '') {
  if (!before && !after) return NONE;
  if (!before && /^\s*%$/.test(after)) return PERCENT;
  const key = `${before}\n${after}`;
  if (!units.has(key)) units.set(key, Object.freeze({ before, after }));
  return units.get(key);
}

// ---- Money -----------------------------------------------------------------------------------------------------------

/** Signs of money, and the letters that can stand for it. */
export const SIGNS = '$€£¥₩₹₽₺₫฿₱₪₴';
const MONEY = {
  AED: '', AUD: 'A$ AU$', BRL: 'R$', CAD: 'C$ CA$', CHF: 'Fr Fr.', CNY: 'RMB CN¥ 人民币 人民幣', CZK: 'Kč', DKK: '', EUR: '€ 欧元 歐元 ユーロ', GBP: '£', HKD: 'HK$ 港元 港币 港幣', HUF: 'Ft', IDR: 'Rp',
  ILS: '₪', INR: '₹ Rs Rs.', JPY: '円 JP¥ 日元 日圓', KRW: '₩ 원', MXN: 'MX$', MYR: 'RM', NOK: '', NZD: 'NZ$', PHP: '₱', PLN: 'zł', RUB: '₽', SEK: '', SGD: 'S$',
  THB: '฿', TRY: '₺', TWD: 'NT$ NTD 新台幣 新台币 台幣 台币', UAH: '₴', USD: 'US$ 美元 美金 ドル', VND: '₫', ZAR: '',
};
// What people call the money of the place they are in, whichever that is.
const LOOSE = { $: 'AUD BRL CAD HKD MXN NZD SGD TWD USD', '¥': 'CNY JPY', 元: 'CNY HKD TWD', 块: 'CNY HKD TWD', 塊: 'CNY HKD TWD', 圆: 'CNY HKD TWD', 圓: 'CNY HKD TWD', kr: 'DKK NOK SEK' };
/** The ones that stand before a number as letters. */
export const CODES = [...Object.keys(MONEY), 'RMB', 'NTD', 'RM', 'Rp', 'Rs\\.?', 'kr', 'Fr\\.?'].join('|');
const currencies = new Map(Object.entries(MONEY).flatMap(([code, words]) => [code, ...words.split(' ').filter(Boolean)].map((word) => [word, code])));
for (const [word, codes] of Object.entries(LOOSE)) currencies.set(word, codes);

const wordOf = ({ before, after }) => (before + after).trim();
const currencyOf = (unit) => (unit.date ? undefined : currencies.get(wordOf(unit)));
export const isMoney = (unit) => !!unit.before || currencyOf(unit) !== undefined;
/** Money that has no small change. chinese: ¥ is yuan for who reads this, else yen. */
export const isWhole = (unit, chinese) => /^(?:JPY|KRW|VND|IDR|HUF)$/.test(currencyOf(unit)) || (wordOf(unit) === '¥' && !chinese);
/** Money whose thousands are set apart with a point when three digits follow it: 1.200 €, Rp 150.000. (Petrol has three decimals: €1.759, $3.459.) */
export const isPointed = (unit) => (currencyOf(unit) === 'EUR' && !!unit.after) || /^(?:KRW|VND|IDR|HUF|JPY)$/.test(currencyOf(unit));

// ---- Measures --------------------------------------------------------------------------------------------------------

const KINDS = {
  time: [[1, 's sec secs second seconds 秒'], [60, 'min mins minute minutes 分 分間 分钟 分鐘'], [3600, 'h hr hrs hour hours 時間 小时 小時'], [86400, 'd day days 日 日間 天'], [604800, 'week weeks 週間 周 週 星期 個星期 个星期']],
  mass: [[0.001, 'mg ㎎'], [1, 'g gram grams グラム 克 公克'], [1000, 'kg ㎏ kilogram kilograms キログラム 公斤 千克'], [1e6, 't トン 吨 噸 公噸'], [28.349523125, 'oz'], [453.59237, 'lb lbs pound pounds']],
  length: [[0.001, 'mm ㎜ 毫米 公釐'], [0.01, 'cm ㎝ 厘米 公分'], [1, 'm メートル 米 公尺'], [1000, 'km ㎞ 公里 千米'], [0.0254, 'in inch inches'], [0.3048, 'ft foot feet'], [0.9144, 'yd'], [1609.344, 'mi mile miles']],
  volume: [[0.001, 'ml 毫升 ミリリットル'], [0.01, 'cl'], [0.1, 'dl'], [1, 'l litre litres liter liters リットル 升 公升']],
  data: [[1, 'kb'], [1e3, 'mb'], [1e6, 'gb'], [1e9, 'tb']],
};
const measures = new Map(Object.entries(KINDS).flatMap(([kind, list]) => list.flatMap(([by, words]) => words.split(' ').map((word) => [word, { kind, by }]))));
/** (KG and L are kg and l; M isn't metres.) */
const measureOf = ({ before, after, date }) => {
  if (before || date || !after) return undefined;
  const word = after.trim();
  return measures.get(word) || (word.length > 1 || word === 'L' ? measures.get(word.toLowerCase()) : undefined);
};
export const isMeasure = (word) => !!measureOf({ before: '', after: word });

const DAYS = new Map([[1, 'd day days 日 日間 天'], [7, 'week weeks 週間 周 週 星期 個星期 个星期']].flatMap(([n, words]) => words.split(' ').map((word) => [word, n])));
const MONTHS = new Map([[1, 'month months か月 ヶ月 カ月 ヵ月 ケ月 个月 個月'], [12, 'year years 年 年間']].flatMap(([n, words]) => words.split(' ').map((word) => [word, n])));
/** How many days this unit is, and how many months: a week { days: 7 }, a year { months: 12 }; {} for anything else. */
export function spanOf(unit) {
  const word = unit.after.trim().toLowerCase();
  return isPlain(unit) ? { days: 1 } : unit.before || unit.date ? {} : { days: DAYS.get(word), months: MONTHS.get(word) };
}
export const isSpan = (word) => MONTHS.has(word.toLowerCase());

// ---- Together --------------------------------------------------------------------------------------------------------

// ("1 day" and "2 days" count the same; metres, m, and milliseconds, ms, don't.)
const one = (after) => after.trim().replace(/(\p{L}{2})s$/u, '$1');
const shares = (a, b) => a === b || a.split(' ').some((code) => b.split(' ').includes(code));
export function sameUnit(a, b) {
  if (a === b) return true;
  if (!a.date !== !b.date) return false;
  if (a.before === b.before && one(a.after) === one(b.after)) return true;
  // ($5 and S$3 are the same to who writes them, and so are €5 and 5 EUR. S$ and US$ aren't.)
  const [x, y] = [currencyOf(a), currencyOf(b)];
  return x !== undefined && y !== undefined && shares(x, y);
}
/** The unit for what is made of both, when they are the same: days, rather than day, and S$, rather than $. */
export function either(a, b) {
  const [x, y] = [currencyOf(a), currencyOf(b)];
  if (x !== undefined && y !== undefined) return x.length > y.length ? b : a;
  return b.after.trim().length > a.after.trim().length ? b : a;
}
/** The unit several values can have in common: { unit }, the larger measure of them (hours, for minutes and hours); or { clash },
 *  two that don't go together. One without a unit goes along with the others. */
function commonOf(values) {
  let to = NONE;
  for (const { unit } of values) {
    if (isPlain(unit) || unit === to) continue;
    if (isPlain(to)) to = unit;
    else if (sameUnit(to, unit)) to = either(to, unit);
    else {
      const [x, y] = [measureOf(to), measureOf(unit)];
      if (!x || x.kind !== y?.kind) return { clash: [to, unit] };
      if (y.by > x.by) to = unit;
    }
  }
  return { unit: to };
}
/** The unit several values have in common, for what is made of them all. */
export const shared = (values) => commonOf(values).unit || NONE;
/** The values in the unit they have in common, or null when they don't go together. */
export function alike(values) {
  const { unit, clash } = commonOf(values);
  if (clash) return null;
  const to = measureOf(unit);
  return values.map((v) => {
    if (v.unit === unit || isPlain(v.unit)) return v;
    const from = to && measureOf(v.unit);
    return !from || from.by === to.by ? { ...v, unit } : { ...v, n: (v.n * from.by) / to.by, unit, places: null, fixed: false };
  });
}
/** Two units among these that don't go together, in words: "kg\n$". (A day has none.) */
export const clashOf = (values) => (commonOf(values).clash || []).map(wordOf).join('\n');
/** Numbers to compare these two by: 300 g is less than 1 kg. */
export function sizes(a, b) {
  if (a.unit === b.unit || a.unit.before || b.unit.before) return [a.n, b.n];
  const [x, y] = [measureOf(a.unit), measureOf(b.unit)];
  return x && y && x.kind === y.kind ? [a.n * x.by, b.n * y.by] : [a.n, b.n];
}

// ---- Large numbers ---------------------------------------------------------------------------------------------------

const POWERS = { k: 3, K: 3, M: 6, 十: 1, 百: 2, 千: 3, 万: 4, 萬: 4, 億: 8, 亿: 8 };
/** How many zeros these signs add: 千万 is ten million, 7. */
export const powerOf = (signs) => [...signs].reduce((n, sign) => n + POWERS[sign], 0);
/** What right after a number makes it larger: 5k, 1.5M, 3万円; { length, power }, or null. (千克 is kg and 300 K is a temperature.) */
export function largeAt(text) {
  const m = /^(?:(?:\s?k|K)(?!\p{L})|M(?!\p{L})|\s?(?:[十百千][万萬億亿]|千(?![克米])|[万萬億亿]))/u.exec(text);
  if (!m) return null;
  return { length: m[0].length, power: powerOf(m[0].trim()) };
}
