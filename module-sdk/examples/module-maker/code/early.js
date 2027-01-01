// What is used at the top of a file, before it is there. A file is read as a whole before the module starts: data, go() and reset() only work in what runs later.
import { t } from '../../../kit/texts.js';

const LATER = /Function|^Class/; // (what is in these runs when it is called)
const DOES = /^(?:Expression|If|For|ForOf|ForIn|While|DoWhile|Try|Switch|Block)Statement$/;

/** The statements of the file from this one on that do something now, one right after another. Not what begins with when. */
function runFrom(body, first) {
  const isWhen = (node) => node.expression?.type === 'CallExpression' && node.expression.callee.object?.name === 'when';
  const from = body.indexOf(first);
  let to = from;
  while (to + 1 < body.length && DOES.test(body[to + 1].type) && !isWhen(body[to + 1])) to++;
  return body.slice(from, to + 1);
}
/** Puts these statements in when.opens(() => { … }). */
function wrap(code, run, bring) {
  const [start, end] = [run[0].start, run.at(-1).end];
  const text = code.slice(start, end);
  // (Lines of a text in `…` are left as they are: spaces would be part of it.)
  const lines = text.includes('`') ? [] : [...text.matchAll(/\n(?=[^\n])/g)].map((m) => ({ from: start + m.index + 1, to: start + m.index + 1, insert: '  ' }));
  const opening = `when.opens(${/\bawait\b/.test(text) ? 'async ' : ''}() => {\n  `;
  return { label: t('Put it in when.opens()'), changes: [...bring, { from: start, to: start, insert: opening }, ...lines, { from: end, to: end, insert: '\n});' }] };
}

/** all, ofKit, say: see check.js. bring: () => the changes that import `when`. data: Map of the data by name. */
export function tooEarly(tree, { all, ofKit, say, code, bring, data }) {
  let told = -1; // up to here it has been said
  for (const { name, node, parents } of all) {
    if (!/^(?:data|go|reset)$/.test(name) || node.start < told || !ofKit(name) || parents.some(({ type }) => LATER.test(type))) continue;
    const parent = parents.at(-1);
    if (name === 'data') {
      const field = parent.type === 'MemberExpression' && parent.object === node && !parent.computed && parent.property.name;
      const taken = parent.type === 'VariableDeclarator' && parent.init === node && parent.id.type === 'ObjectPattern';
      if (!taken && !data.has(field)) continue;
    } else if (parent.type !== 'CallExpression' || parent.callee !== node) continue;
    const first = parents[1]; // (parents[0] is the file)
    const run = DOES.test(first.type) ? runFrom(tree.body, first) : null;
    told = run ? run.at(-1).end : first.end;
    say('error', name === 'data' ? parent : node, name === 'go' ? t('No screen is open yet when this runs. Put it in something that runs later, such as when.opens()') : t("The data isn't there yet when this runs. Put it in something that runs later, such as when.opens()"), run && wrap(code, run, bring()));
  }
}
