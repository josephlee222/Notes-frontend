// Yes or no: what stands in an if, and the opposite of it.
import { NUMBER, YESNO } from '../types.js';
import { CHOICE, inside, isOf, joined, memberOf, OR, SAME, UNARY, value } from './tools.js';

const ZERO = value('0', NUMBER);
/** A value as a condition. A list is yes when there is something in it. */
export const testOf = (v) => (isOf(v, 'list') ? joined(value(memberOf(v, 'length'), NUMBER), '>', ZERO, YESNO) : v);

/** Whether one of the two is the more when it isn't the less: not so for what is missing, or can't be compared. */
const isInOrder = (v) => v.sides.every((side) => !side.maybe && !isOf(side, 'any', 'nothing'));
const OPPOSITE = { '===': '!==', '!==': '===', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };
/** The opposite, as a person would write it: a !== b, not !(a === b). */
export function not(v) {
  if (v.not) return isOf(v.not, 'yesno') ? v.not : value(`!${v.code}`, YESNO, UNARY);
  if (v.code === 'true' || v.code === 'false') return value(v.code === 'true' ? 'false' : 'true', YESNO);
  if (isOf(v, 'list')) return joined(value(memberOf(v, 'length'), NUMBER), '===', ZERO, YESNO);
  if (OPPOSITE[v.sign] && (v.sign.endsWith('==') || isInOrder(v))) return joined(v.sides[0], OPPOSITE[v.sign], v.sides[1], YESNO);
  return value(`!${inside(v, UNARY)}`, YESNO, UNARY, { not: v });
}

const isNumeric = (v) => typeof v.literal === 'string' && /^\s*-?\d+(?:\.\d+)?\s*$/.test(v.literal);
/** Two values of which one is a number: what is written as a text in the other is one, too. */
export function alike(w, a, b) {
  const fit = (one, other) => {
    if (!isOf(other, 'number') || isOf(one, 'number', 'nothing')) return one;
    return isNumeric(one) || isOf(one, 'text') ? w.asNumber(one) : one;
  };
  return [fit(a, b), fit(b, a)];
}
export const SIGN = { '=': '===', '==': '===', '===': '===', '!=': '!==', '!==': '!==', '<': '<', '<=': '<=', '>': '>', '>=': '>=' };
/** What nothing is: no value, or an empty text. What can't be a text is only looked at for being there. */
const isNothing = (w, v) => (isOf(v, 'number', 'yesno', 'thing', 'note', 'nothing') ? value(`${inside(v, UNARY)} == null`, YESNO, SAME, { not: value(`${inside(v, UNARY)} != null`, YESNO, SAME) }) : w.call('empty', [v.code], YESNO));
export function compared(w, a, sign, b) {
  const is = SIGN[sign];
  for (const [one, other] of [[a, b], [b, a]]) {
    const none = isOf(other, 'nothing') || (other.literal === '' && isOf(one, 'number'));
    if (none && (is === '===' || is === '!==')) return is === '===' ? isNothing(w, one) : not(isNothing(w, one));
  }
  const [x, y] = alike(w, a, b);
  // (What is missing is less than 5, and not neither less nor more.)
  const known = (v, other) => (is !== '===' && is !== '!==' && v.maybe && isOf(v, 'number') && isOf(other, 'number') ? w.asNumber(v) : v);
  return joined(known(x, y), is, known(y, x), YESNO);
}

/** Whether it is a number, and not 0. */
const isSure = (v) => (typeof v.literal === 'number' ? v.literal !== 0 : v.sign === '*' && v.sides.every(isSure));
/** a / b, or what is left of it (%). By nothing it is 0, as in the texts of the layout: the average of an empty list would be no number at all. */
export function divided(w, a, sign, b) {
  const plain = joined(a, sign, b, NUMBER);
  if (isSure(b)) return plain;
  // (What is different each time, or has to be waited for, is asked for once.)
  const by = /\bawait |\b(?:random|pick|shuffle)\(/.test(b.code) ? w.first('by', b) : b;
  return value(`${inside(by, OR)} ? ${by === b ? plain.code : joined(a, sign, by, NUMBER).code} : 0`, NUMBER, CHOICE);
}
