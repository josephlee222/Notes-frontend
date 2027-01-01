// What happens when a part is pressed or filled in, in code: where that stands, or a place for it.
import { addImport } from '../code/imports.js';

const find = (code, kind, name) => new RegExp(`\\bwhen\\s*\\.\\s*${kind}\\s*\\(\\s*(['"\`])${name.replace(/\$/g, '\\$')}\\1`, 'u').exec(code);
/** The line of when.pressed('name', …), from 1; 0 when there is none. */
export function lineOf(code, kind, name) {
  const at = find(code, kind, name);
  return at ? code.slice(0, at.index).split('\n').length : 0;
}
/** The code with an empty one at its end, if there is none yet: { code, line: where to write }. */
export function withHandler(code, kind, name) {
  const there = lineOf(code, kind, name);
  if (there) return { code, line: there };
  const change = addImport(code, 'when');
  const base = (change ? code.slice(0, change.from) + change.insert + code.slice(change.to) : code).trimEnd();
  const before = `${base}${base ? '\n\n' : ''}`;
  return { code: `${before}when.${kind}('${name}', () => {\n  \n});\n`, line: before.split('\n').length + 1 };
}
