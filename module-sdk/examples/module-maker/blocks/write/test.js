// Yes or no: what stands in an if, and the opposite of it.
import { NUMBER, YESNO } from '../types.js';
import { inside, isOf, joined, memberOf, UNARY, value } from './tools.js';

const ZERO = value('0', NUMBER);
/** A value as a condition. A list is yes when there is something in it. */
export const testOf = (v) => (isOf(v, 'list') ? joined(value(memberOf(v, 'length'), NUMBER), '>', ZERO, YESNO) : v);

const OPPOSITE = { '===': '!==', '!==': '===', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };
/** The opposite, as a person would write it: a !== b, not !(a === b). */
export function not(v) {
  if (v.not) return v.not;
  if (v.code === 'true' || v.code === 'false') return value(v.code === 'true' ? 'false' : 'true', YESNO);
  if (isOf(v, 'list')) return joined(value(memberOf(v, 'length'), NUMBER), '===', ZERO, YESNO);
  if (OPPOSITE[v.sign]) return joined(v.sides[0], OPPOSITE[v.sign], v.sides[1], YESNO);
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
export function compared(w, a, sign, b) {
  const [x, y] = alike(w, a, b);
  return joined(x, SIGN[sign], y, YESNO);
}
