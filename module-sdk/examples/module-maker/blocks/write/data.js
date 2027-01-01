// What the blocks of "Data" become. Lists are changed in place or given anew; the data of a module notices both (made/data.js).
import { t } from '../../../../kit/texts.js';
import { quote } from '../../model/print.js';
import { ANY, listOf, NUMBER, typeOfData, YESNO } from '../types.js';
import { forChoice } from './chosen.js';
import { compared, not, testOf } from './test.js';
import { around, ATOM, CHOICE, inside, isName, isOf, joined, memberOf, object, UNARY, value } from './tools.js';

/** A name, or the field of one: what can stand on both sides of = and is worked out at once. */
const isSimple = (v) => isName(v) && !v.maybe;
/** The number before this one: blocks count from 1, lists from 0. */
export const before = (v) => (v.sign === '+' && v.sides[1].literal === 1 ? v.sides[0] : typeof v.literal === 'number' ? value(String(v.literal - 1), NUMBER, v.literal < 1 ? UNARY : ATOM) : joined(v, '-', value('1', NUMBER), NUMBER));
export const opposite = (v) => (typeof v.literal === 'number' ? value(String(-v.literal), NUMBER, v.literal > 0 ? UNARY : ATOM, { literal: -v.literal }) : value(`-${inside(v, ATOM)}`, NUMBER, UNARY));
/** x += 2, or x -= 2 where it is less. */
const changedBy = (code, by) => (by.literal < 0 ? `${code} -= ${-by.literal};` : by.code[0] === '-' && by.order === UNARY ? `${code} -= ${by.code.slice(1)};` : `${code} += ${inside(by, CHOICE)};`);

/** Lines that do something with a thing. Where it isn't there by name yet, it is looked up first and may be missing. */
function withThing(w, v, fn) {
  if (isSimple(v)) return fn(v);
  if (v.steady && v.type.fields) return fn({ ...v, maybe: false });
  if (isName(v)) return around(`if (${v.code})`, [fn({ ...v, maybe: false })].flat(), true);
  const name = w.fresh('found');
  return [`const ${name} = ${v.code};`, ...around(`if (${name})`, [fn(value(name, v.type))].flat(), true)];
}
/** member is value, for a field that is yes or no: one.done, !one.done */
function isSame(w, member, v) {
  if (isOf(member, 'yesno') && v.code === 'true') return member;
  if (isOf(member, 'yesno') && v.code === 'false') return not(member);
  return compared(w, member, '=', v);
}
const field = (w, block) => quote(w.field(block, 'FIELD'));
/** Where a list isn't sure to be there, an empty one. */
const listIn = (w, block, input = 'LIST') => w.value(block, input, 'list');
/** Looks at each thing of a list in a small function of its own: one => one.title */
const each = (w, list, how, fn) => {
  const one = w.small('one');
  return `${memberOf(list, how)}((${one}) => ${fn(value(one, list.type?.of || ANY))})`;
};
/** The place of a thing in a list: by its id, or by itself where the list has only texts or numbers. */
function placeOf(w, list, v) {
  if (list.type?.of?.kind !== 'thing') return `${list.code}.indexOf(${v.code})`;
  const wanted = v.steady || isName(v) ? v : w.first('found', v); // (once, and not for each: it may be any one of them)
  return each(w, list, 'findIndex', (one) => `${one.code}.id === ${memberOf(wanted, 'id')}`);
}
const fits = (w, list, v) => (list.type?.of?.kind === 'number' && isOf(v, 'text') ? w.asNumber(v) : v);
/** The value for data or a field: a number where it is one. */
const asKind = (w, type, v) => (type?.kind === 'number' ? w.asNumber(v) : v);
const START = { number: '0', text: "''", date: "''", yesno: 'false', list: '[]', records: '[]' };
const TOTALS = { sum: 'sum', average: 'average', max: 'max', min: 'min' };

export const DATA = {
  set_data(w, block) {
    const to = w.data(block);
    return to.data && `${to.code} = ${asKind(w, to.type, forChoice(w, w.value(block, 'VALUE'), (data) => data === to.data)).code};`;
  },
  change_data: (w, block) => w.data(block).data && changedBy(w.data(block).code, w.value(block, 'BY', 'number')),
  switch_data: (w, block) => w.data(block).data && `${w.data(block).code} = !${w.data(block).code};`,
  reset: (w, block) => w.data(block).data && `${w.kit('reset')}(${w.dataName(block)});`,
  data: (w, block) => w.data(block),
  name(w, block) {
    const name = String(w.field(block, 'USE'));
    const is = w.look(name);
    if (!is) w.problem(block, name === 'item' ? t('There is no “item” here: only what is pressed or changed in a list has one, or a block that goes through a list.') : t('There is no “{name}” here.', { name: name || '?' }));
    return is ? value(is.code, is.type, ATOM, { maybe: is.maybe, steady: is.steady }) : value('null', ANY);
  },
  remember(w, block) {
    const name = String(w.field(block, 'VAR') || 'result');
    const v = w.value(block, 'VALUE');
    const how = w.handler?.plan.how.get(block.id);
    const there = how === 'set' && w.look(name);
    if (there) {
      there.type = !there.type || there.type.kind === v.type.kind ? v.type : ANY;
      there.maybe = v.maybe;
      there.steady = v.steady;
      return `${there.code} = ${v.code};`;
    }
    const code = w.fresh(name);
    w.give(name, { code, type: v.type, maybe: v.maybe, steady: v.steady });
    return `${how === 'let' ? 'let' : 'const'} ${code} = ${v.code};`;
  },

  add_value(w, block) {
    const to = w.data(block);
    return to.data && `${to.code}.push(${fits(w, to, w.value(block, 'VALUE')).code});`;
  },
  add_thing(w, block) {
    const to = w.data(block);
    if (!to.data) return null;
    const fields = w.project.data[to.data]?.fields || {};
    for (const name of block.extraState?.fields || []) if (!fields[name]) w.problem(block, t('“{name}” is not one of its fields any more.', { name }), 'warning');
    const pairs = Object.entries(fields).map(([name, f]) => {
      const kind = typeof f === 'string' ? f : f.kind;
      return [name, block.inputs?.[`FIELD_${name}`] ? asKind(w, typeOfData({ kind }), w.value(block, `FIELD_${name}`)).code : START[kind] || "''"];
    });
    return `${to.code}.push(${object(pairs)});`;
  },
  remove_thing(w, block) {
    const from = w.data(block);
    const what = w.value(block, 'THING');
    if (!from.data) return null;
    if (from.type.of?.kind === 'thing') return withThing(w, what, (v) => `${from.code} = ${each(w, from, 'filter', (one) => `${one.code}.id !== ${v.code}.id`)};`);
    const at = w.fresh('at');
    return [`const ${at} = ${placeOf(w, from, fits(w, from, what))};`, `if (${at} >= 0) ${from.code}.splice(${at}, 1);`];
  },
  remove_undo(w, block) {
    const from = w.data(block);
    const what = w.value(block, 'THING');
    const { text, given } = w.said(w.value(block, 'TEXT'));
    if (!from.data) return null;
    const [at, gone] = [w.fresh('at'), w.fresh('gone')];
    const message = `${w.kit('toast')}(${text}, ${object([...given, ['undo', `() => ${from.code}.splice(${at}, 0, ${gone})`]])});`;
    return [`const ${at} = ${placeOf(w, from, fits(w, from, what))};`, ...around(`if (${at} >= 0)`, [`const [${gone}] = ${from.code}.splice(${at}, 1);`, message])];
  },
  remove_at(w, block) {
    const from = w.data(block);
    const n = w.value(block, 'N', 'number');
    if (!from.data) return null;
    // (splice(-1, 1) takes the last one away, and there is no number 0.)
    if (typeof n.literal === 'number') return n.literal >= 1 ? `${from.code}.splice(${before(n).code}, 1);` : void w.problem(block, t('Numbers of a list begin with 1.'), 'warning');
    return `${from.code} = ${from.code}.filter((${w.small('one')}, i) => i !== ${before(n.code.includes('await ') ? w.first('at', n) : n).code});`;
  },
  remove_where(w, block) {
    const from = w.data(block);
    return from.data && `${from.code} = ${each(w, from, 'filter', (one) => not(isSame(w, w.member(block, one), w.atOnce(() => w.value(block, 'VALUE')))).code)};`;
  },
  keep_last: (w, block) => w.data(block).data && `${w.data(block).code} = ${w.kit('lastOf')}(${w.data(block).code}, ${w.value(block, 'N', 'number').code});`,
  count(w, block) {
    const list = listIn(w, block);
    if (list.where) return w.call('count', list.where, NUMBER);
    return isOf(list, 'list') && !list.maybe ? value(memberOf(list, 'length'), NUMBER) : w.call('count', [list.code], NUMBER);
  },
  is_empty: (w, block) => w.call('empty', [w.value(block, 'VALUE').code], YESNO),
  at(w, block) {
    const list = listIn(w, block);
    return value(`${inside(list, ATOM)}${list.maybe ? '?.' : ''}[${before(w.value(block, 'N', 'number')).code}]`, list.type?.of || ANY, ATOM, { maybe: true });
  },
  one_of(w, block) {
    const list = listIn(w, block);
    return { ...w.call(w.choice(block, 'WHICH'), [list.code], list.type?.of || ANY), maybe: true };
  },
  last_of(w, block) {
    const list = listIn(w, block);
    return w.call('lastOf', [list.code, w.value(block, 'N', 'number').code], isOf(list, 'list') ? list.type : listOf());
  },
  total(w, block) {
    const list = listIn(w, block);
    if (list.type?.of?.kind === 'thing') w.problem(block, t('These are things, not numbers. Take the block that says which field counts.'), 'warning');
    return w.call(TOTALS[w.choice(block, 'WHAT')], [list.code], NUMBER);
  },
  list(w, block) {
    const many = Math.min(Math.max(block.extraState?.items ?? 2, 0), 50);
    const items = Array.from({ length: many }, (_, i) => w.value(block, `ITEM${i}`, 'loose'));
    return value(`[${items.map((v) => v.code).join(', ')}]`, listOf(items[0]?.type), ATOM, { items });
  },

  field: (w, block) => w.member(block, w.value(block, 'THING')),
  set_field: (w, block) => withThing(w, w.value(block, 'THING'), (v) => {
    const to = w.member(block, v);
    const field = String(w.field(block, 'FIELD'));
    return `${to.code} = ${asKind(w, to.type, forChoice(w, w.value(block, 'VALUE'), (data) => String(data ?? '').split('.').slice(1).join('.') === field)).code};`;
  }),
  change_field: (w, block) => withThing(w, w.value(block, 'THING'), (v) => changedBy(w.member(block, v).code, w.value(block, 'BY', 'number'))),
  switch_field: (w, block) => withThing(w, w.value(block, 'THING'), (v) => `${w.member(block, v).code} = !${w.member(block, v).code};`),
  find(w, block) {
    const list = listIn(w, block);
    const one = value('one', list.type?.of || ANY);
    w.member(block, one);
    return { ...w.call('find', [list.code, field(w, block), w.value(block, 'VALUE').code], list.type?.of || ANY), maybe: true };
  },
  where(w, block) {
    const list = listIn(w, block);
    w.member(block, value('one', list.type?.of || ANY));
    const given = [list.code, field(w, block), w.value(block, 'VALUE').code];
    return { ...w.call('where', given, isOf(list, 'list') ? list.type : listOf()), where: given };
  },
  filter(w, block) {
    const list = listIn(w, block);
    const name = String(w.field(block, 'VAR') || 'item');
    const code = w.own(name);
    const test = w.withNames([[name, code, list.type?.of || ANY]], () => w.atOnce(() => testOf(w.value(block, 'TEST', 'test'))));
    return value(`${memberOf(list, 'filter')}((${code}) => ${test.code})`, isOf(list, 'list') ? list.type : listOf(), ATOM, { maybe: list.maybe });
  },
  fields_of(w, block) {
    const list = listIn(w, block);
    let type = ANY;
    const code = each(w, list, 'map', (one) => {
      const is = w.member(block, one);
      type = is.type;
      return is.code;
    });
    return value(code, listOf(type), ATOM, { maybe: list.maybe });
  },
  total_of(w, block) {
    const list = listIn(w, block);
    const what = TOTALS[w.choice(block, 'WHAT')];
    if (what === 'max' || what === 'min') return w.call(what, [each(w, list, 'map', (one) => w.member(block, one).code)], NUMBER);
    w.member(block, value('one', list.type?.of || ANY));
    return w.call(what, [list.code, field(w, block)], NUMBER);
  },
  sorted(w, block) {
    const list = listIn(w, block);
    w.member(block, value('one', list.type?.of || ANY));
    return w.call('sorted', [list.code, field(w, block), ...(w.choice(block, 'DOWN') ? ['true'] : [])], isOf(list, 'list') ? list.type : listOf());
  },
};
