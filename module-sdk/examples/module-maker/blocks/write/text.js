// What the blocks of "Text" and "Dates" become.
import { t } from '../../../../kit/texts.js';
import { holes } from '../../made/expr.js';
import { quote } from '../../model/print.js';
import { DAY, listOf, NUMBER, TEXT, YESNO } from '../types.js';
import { opposite } from './data.js';
import { ATOM, CHOICE, inside, isOf, joined, OR, PLUS, textValue, TIMES, value } from './tools.js';

const num = (code) => value(code, NUMBER);
const textIn = (w, block, input) => w.value(block, input, 'text');
/** Several values as one text: `${a} of ${b}`. Where a text in it has quotes or the signs of a comment they are put together with +, which stays easy to read. */
function together(parts) {
  const shown = (v) => (v.maybe ? `${inside(v, OR)} ?? ''` : v.code);
  const isText = (v) => typeof v.literal === 'string';
  const texts = parts.filter((v) => !(isText(v) && !v.literal));
  if (!texts.length) return textValue('', TEXT);
  if (texts.every(isText)) return textValue(texts.map((v) => v.literal).join(''), TEXT);
  if (texts.some((v) => isText(v) && /['"`\\]|\/[/*]/.test(v.literal))) {
    const all = isOf(texts[0], 'text') || isOf(texts[1] || texts[0], 'text') ? texts : [textValue('', TEXT), ...texts];
    return value(all.map((v) => inside({ code: shown(v), order: v.maybe ? CHOICE : v.order }, TIMES)).join(' + '), TEXT, PLUS);
  }
  return value(`\`${texts.map((v) => (isText(v) ? v.literal.replace(/\$\{/g, '\\${').replace(/\r/g, '\\r') : `\${${shown(v)}}`)).join('')}\``, TEXT);
}

export const WORDS = {
  words: (w, block) => w.words(block),
  text(w, block) {
    const text = String(w.field(block, 'TEXT') ?? '');
    return holes(text).length ? w.words(block) : textValue(text, TEXT);
  },
  join: (w, block) => together(Array.from({ length: Math.min(Math.max(block.extraState?.items ?? 2, 0), 50) }, (_, i) => w.value(block, `ITEM${i}`, 'loose'))),
  several(w, block) {
    let n = w.value(block, 'N', 'number');
    // (The words of tn() are found by what stands before them: a text in there would be in the way.)
    if (/['"]/.test(n.code)) n = w.first('many', n);
    const given = [];
    for (const field of ['ONE', 'TEXT']) w.withNames([['n', 'n', NUMBER]], () => given.push(...(w.words(block, field).words?.given || [])));
    const values = [...new Map(given)].filter(([name]) => name !== 'n');
    return w.call('tn', [n.code, quote(w.field(block, 'ONE')), quote(w.field(block, 'TEXT')), ...(values.length ? [`{ ${values.map(([name, code]) => (name === code ? name : `${name}: ${code}`)).join(', ')} }`] : [])], TEXT);
  },
  size_of: (w, block) => w.call(w.choice(block, 'HOW'), [textIn(w, block, 'TEXT').code], NUMBER),
  change_case: (w, block) => w.call(w.choice(block, 'HOW'), [textIn(w, block, 'TEXT').code], TEXT),
  contains: (w, block) => w.call('contains', [w.value(block, 'IN').code, w.value(block, 'WHAT').code], YESNO),
  starts(w, block) {
    const text = textIn(w, block, 'TEXT');
    const sure = isOf(text, 'text', 'day') && !text.maybe;
    return value(`${sure ? inside(text, ATOM) : `String(${text.maybe ? `${inside(text, OR)} ?? ''` : text.code})`}.${w.choice(block, 'HOW')}(${textIn(w, block, 'WHAT').code})`, YESNO);
  },
  replace: (w, block) => w.call('replace', ['TEXT', 'FROM', 'TO'].map((input) => textIn(w, block, input).code), TEXT),
  letters: (w, block) => w.call('letters', [textIn(w, block, 'TEXT').code, w.value(block, 'FROM', 'number').code, w.value(block, 'TO', 'number').code], TEXT),
  split: (w, block) => w.call('split', [textIn(w, block, 'TEXT').code, textIn(w, block, 'BY').code], listOf(TEXT)),
  lines: (w, block) => w.call('split', [textIn(w, block, 'TEXT').code], listOf(TEXT)),
  join_list: (w, block) => w.call('join', [w.value(block, 'LIST', 'list').code, textIn(w, block, 'BY').code], TEXT),
};

const now = (w) => `${w.kit('now')}()`;
/** What is surely a day can be written at once; anything else may still be empty. */
const isSure = (v) => v.sure || (isOf(v, 'day') && typeof v.literal === 'string');
const DAYS = { day: [9, 10], month: [6, 7], year: [1, 4] };
const dayOnly = (w, block, input = 'DAY') => w.value(block, input);
/** weekday() and the like take today where nothing is said. */
const orToday = (v) => (/^today_?\(\)$/.test(v.code) ? [] : [v.code]);
export const DATES = {
  today: (w) => ({ ...w.call('today', [], DAY), sure: true }),
  day(w, block) {
    const day = String(w.field(block, 'DAY'));
    const date = /^\d{4}-\d\d-\d\d$/.test(day) && new Date(`${day}T12:00:00Z`);
    if (date && !Number.isNaN(+date) && date.toISOString().slice(0, 10) === day) return textValue(day, DAY);
    w.problem(block, t('There is no such day.'));
    return { ...w.call('today', [], DAY), sure: true };
  },
  add_days(w, block) {
    const n = w.value(block, 'N', 'number');
    const day = dayOnly(w, block);
    return { ...w.call('addDays', [day.code, (w.choice(block, 'HOW') === 'before' ? opposite(n) : n).code], DAY), sure: isSure(day) };
  },
  days_between: (w, block) => w.call('daysBetween', [dayOnly(w, block, 'FROM').code, dayOnly(w, block, 'TO').code], NUMBER),
  is_weekday(w, block) {
    const is = w.call('weekdayNumber', orToday(dayOnly(w, block)), NUMBER);
    const which = w.choice(block, 'WHICH');
    return which === 'weekend' ? joined(is, '>', num('5'), YESNO) : which === 'work' ? joined(is, '<', num('6'), YESNO) : joined(is, '===', num(which), YESNO);
  },
  day_text(w, block) {
    const day = dayOnly(w, block);
    const how = w.choice(block, 'HOW');
    if (how === 'near') return w.call('dayText', [day.code], TEXT);
    if (how === 'weekday') return w.call('weekday', orToday(day), TEXT);
    if (how === 'date') return w.call(isSure(day) ? 'dateText' : 'textOf', [day.code], TEXT);
    const month = w.call('dateText', [day.code, "{ month: 'long' }"], TEXT);
    return isSure(day) ? month : value(`${inside(day, TIMES)} && ${month.code}`, TEXT, 10);
  },
  day_part(w, block) {
    const [from, to] = DAYS[w.choice(block, 'WHICH')];
    return w.call('number', [w.call('letters', [dayOnly(w, block).code, from, to]).code], NUMBER);
  },
  last_days: (w, block) => w.call('lastDays', [w.value(block, 'N', 'number').code], listOf(DAY)),
  hour: (w) => w.call('hour', [], NUMBER),
  time: (w) => w.call('timeText', [now(w)], TEXT),
  now: (w) => num(now(w)),
  since(w, block) {
    const unit = w.choice(block, 'UNIT');
    const ago = `(${now(w)} - ${inside(w.value(block, 'THEN', 'number'), TIMES)}) / ${unit}`;
    return unit === '3600000' ? w.call('round', [ago, '1'], NUMBER) : w.call('floor', [ago], NUMBER);
  },
};
