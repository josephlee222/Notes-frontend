// The small sums of texts and layouts (made/expr.js) as JavaScript: goal - glasses is data.goal - data.glasses. They read the same, but here every name has to say where
// it comes from.
import { t } from '../../../../kit/texts.js';
import { compile, tokens } from '../../made/expr.js';
import { ANY, DAY, fieldOfType, NUMBER, TEXT, typeOfData, YESNO } from '../types.js';
import { compared, divided, not, SIGN, testOf } from './test.js';
import { CHOICE, inside, isOf, joined, memberOf, OR, orEmpty, textValue, UNARY, value, ATOM } from './tools.js';

const LEVELS = [['or', '||'], ['and', '&&'], [...Object.keys(SIGN), 'contains'], ['+', '-'], ['*', '/', '%']];
const WORDS = { true: value('true', YESNO), false: value('false', YESNO), nothing: value('null', { kind: 'nothing' }), null: value('null', { kind: 'nothing' }) };
const GIVES = {
  ...Object.fromEntries('round floor ceil abs min max clamp number length words count sum average daysBetween weekdayNumber now hour'.split(' ').map((name) => [name, NUMBER])),
  ...Object.fromEntries('num percent amount upper lower trim replace letters join weekday dayText dateText timeText momentText relativeText'.split(' ').map((name) => [name, TEXT])),
  ...{ contains: YESNO, empty: YESNO, today: DAY, addDays: DAY },
};
const SAME = new Set(['sorted', 'where', 'lastOf']); // (the same list, shorter or in another order)
const ONE = new Set(['first', 'last', 'find']);
const LISTS = { split: TEXT, lastDays: DAY, upTo: NUMBER };
/** What a function of the kit gives, by its name and what the first thing is that it is given. One of a list may be missing. */
export const typeOfCall = (name, given = ANY) => (ONE.has(name) ? { ...(given.of || ANY), maybe: true } : GIVES[name] || (SAME.has(name) ? given : LISTS[name] ? { kind: 'list', of: LISTS[name] } : ANY));

/** What a name in a sum is: one of this place, a field of `item`, data, or the note, what was given, the screen. */
function nameOf(w, block, name) {
  const here = w.look(name);
  if (here) return value(here.code, here.type);
  const item = w.item();
  if (item && fieldOfType(item.type, name) && (item.type.fields || !w.project.data[name])) return value(memberOf(value(w.look('item').code), name), fieldOfType(item.type, name));
  if (w.project.data[name]) return value(memberOf(value(w.kit('data')), name), typeOfData(w.project.data[name]));
  if (name === 'note') return w.noteBeside();
  if (name === 'given') return w.givenHere();
  if (name === 'screen') return w.call('screen', [], TEXT);
  w.problem(block, t('There is no “{name}” here.', { name }));
  return value('null', ANY);
}

export function writeSum(w, block, source) {
  const text = String(source ?? '');
  if (compile(text).error) {
    w.problem(block, text.trim() ? t("The sum “{sum}” can't be read.", { sum: text.trim() }) : t('Write a sum here, such as goal - glasses.'));
    return value('0', NUMBER);
  }
  const all = tokens(text);
  let at = 0;
  const take = (...texts) => at < all.length && all[at].kind !== 'text' && texts.includes(all[at].text) && all[at++].text;

  function choice() {
    const test = level(0);
    if (!take('?')) return test;
    const yes = choice();
    take(':');
    return either(test, yes, choice());
  }
  function level(n) {
    if (n === 2 && take('not', '!')) return not(level(2));
    if (n === LEVELS.length) return unary();
    let left = level(n + 1);
    for (let sign; (sign = take(...LEVELS[n])); ) {
      const right = level(n + 1);
      if (n === 0) left = joined(testOf(left), '||', right, left.type.kind === right.type.kind ? left.type : ANY);
      else if (n === 1) left = joined(testOf(left), '&&', right, right.type);
      else if (sign === 'contains') left = w.call('contains', [left.code, right.code], YESNO);
      else if (n === 2) left = compared(w, left, sign, right);
      else if (sign === '+' && (isOf(left, 'text', 'day') || isOf(right, 'text', 'day'))) left = joined(orEmpty(left), '+', orEmpty(right), TEXT);
      else {
        const [a, b] = sign === '+' ? [left, right].map((v) => (v.maybe ? w.asNumber(v) : v)) : [w.asNumber(left), w.asNumber(right)];
        left = sign === '/' || sign === '%' ? divided(w, a, sign, b) : joined(a, sign, b, NUMBER);
      }
    }
    return left;
  }
  function unary() {
    if (take('-')) {
      const what = w.asNumber(unary());
      return value(`-${inside(what, what.code.startsWith('-') ? ATOM : UNARY)}`, NUMBER, UNARY);
    }
    let is = single();
    for (;;) {
      if (take('.')) {
        const key = all[at++].text;
        const type = key === 'length' && isOf(is, 'text', 'list', 'any') ? NUMBER : fieldOfType(is.type, key);
        if (!type) w.problem(block, t('“{name}” is not one of its fields.', { name: key }));
        is = value(memberOf(is, key), type || ANY, ATOM, { maybe: is.maybe });
      } else if (take('[')) {
        const key = choice();
        take(']');
        is = value(`${inside(is, ATOM)}${is.maybe ? '?.' : ''}[${key.code}]`, is.type.kind === 'list' ? is.type.of : ANY, ATOM, { maybe: true });
      } else return is;
    }
  }
  function single() {
    const { kind, text: is } = all[at++];
    if (kind === 'number') return value(String(+is), NUMBER, ATOM, { literal: +is });
    if (kind === 'text') return textValue(is, TEXT);
    if (is === '(') {
      const what = choice();
      take(')');
      return what;
    }
    if (take('(')) {
      const given = [];
      while (!take(')')) {
        take(',');
        given.push(choice());
      }
      if (is === 'if') return either(given[0] || WORDS.false, given[1] || WORDS.nothing, given[2] || WORDS.nothing);
      const { maybe, ...type } = typeOfCall(is, given[0]?.type);
      return value(w.call(is, given.map((g) => g.code)).code, type, ATOM, maybe && { maybe });
    }
    return Object.hasOwn(WORDS, is) ? WORDS[is] : nameOf(w, block, is);
  }
  return choice();
}
export const either = (test, a, b) => value(`${inside(testOf(test), OR)} ? ${inside(a, CHOICE)} : ${inside(b, CHOICE)}`, a.type?.kind === b.type?.kind ? a.type : a.type?.kind === 'nothing' ? b.type : b.type?.kind === 'nothing' ? a.type : ANY, CHOICE);
