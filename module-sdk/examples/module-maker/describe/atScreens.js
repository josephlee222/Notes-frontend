// when.opens('book', …) in the code of another screen does the same as at its own. But there it can be a block, and in the other file it would keep all from being some.
import { parse, textOf } from '../code/parse.js';
import { codePieces, joinCode } from '../model/ownCode.js';
import { codeFrom } from './code.js';
import { isCode, nameOf, SHARED } from './format.js';

/** The screen that this statement is about: 'book' of when.opens('book', …). */
function opensOf({ type, expression: call }) {
  const { object, property } = (type === 'ExpressionStatement' && call.type === 'CallExpression' && call.callee.type === 'MemberExpression' && call.callee) || {};
  return object?.name === 'when' && property.name === 'opens' && call.arguments.length === 2 ? textOf(call.arguments[0]) : undefined;
}

/** The files with each of those at its screen, where it needs nothing of the file that it stands in. screens: the names of all; before: the files of the project that is changed. */
export function atScreens(files, { screens, before }) {
  const now = { ...files };
  for (const file of Object.keys(files).filter(isCode)) {
    const code = codeFrom(now[file]);
    const pieces = codePieces(code);
    if (!pieces) continue;
    const { body } = parse(code).tree;
    // (A function that is shared is there for every screen.)
    const isFree = (id) => [...pieces.used([id])].every((one) => one === id || (file === SHARED && body[one].type === 'FunctionDeclaration'));
    const gone = [];
    body.forEach((node, i) => {
      const to = opensOf(node);
      const { from, to: end } = pieces.places[i];
      const text = code.slice(from, end).trim();
      if (!to || to === nameOf(file) || !screens.includes(to) || !isFree(String(i)) || before[file]?.includes(text)) return;
      const there = now[`${to}.js`] ?? before[`${to}.js`] ?? '';
      const own = codePieces(there)?.makers;
      if (!own || [...pieces.calls([String(i)]), ...pieces.makers.keys()].some((name) => own.has(name))) return; // (there it would mean something else)
      now[`${to}.js`] = joinCode(there, `${text}\n`).text;
      gone.push([from, end]);
    });
    if (gone.length) now[file] = gone.reduceRight((all, [from, to]) => all.slice(0, from) + all.slice(to), code).replace(/\n{3,}/g, '\n\n').trim();
  }
  return now;
}
