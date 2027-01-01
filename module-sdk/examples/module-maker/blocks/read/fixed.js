// What is written at the top of a file and is always the same, as const GOAL = 8: blocks have no such place, so every function that uses it gets it.
import { print } from '../../model/print.js';
import { numberIn } from './heads.js';

/** A list or an object, which is kept under its name. A number or a text is written where its name was. */
export const isMany = (value) => value !== null && typeof value === 'object';
/** What is always the same, a number, a text, or a list or an object of those, as { value }; else null. */
export function fixedIn(node) {
  if (node?.type === 'Literal') return node.regex || node.bigint ? null : { value: node.value };
  if (node?.type === 'TemplateLiteral') return node.expressions.length ? null : { value: node.quasis[0].value.cooked };
  if (node?.type === 'UnaryExpression') {
    const is = node.operator === '-' && fixedIn(node.argument);
    return typeof is?.value === 'number' ? { value: -is.value } : null;
  }
  if (node?.type === 'BinaryExpression') {
    const value = numberIn(node);
    return value === undefined ? null : { value };
  }
  if (node?.type === 'ArrayExpression') {
    const all = node.elements.map(fixedIn);
    return all.every(Boolean) ? { value: all.map((one) => one.value) } : null;
  }
  if (node?.type !== 'ObjectExpression' || !node.properties.every((p) => p.type === 'Property' && !p.computed && !p.method)) return null;
  const all = node.properties.map((p) => [p.key.name ?? p.key.value, fixedIn(p.value)]);
  return all.every(([, one]) => one) ? { value: Object.fromEntries(all.map(([key, one]) => [key, one.value])) } : null;
}
/** The same as code, in one line. */
export const inLine = (value) => print(value).replace(/\n\s*/g, ' ');
