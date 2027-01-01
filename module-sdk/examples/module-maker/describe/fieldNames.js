// A field of the things in a list gets another name in code. Only the tree tells what is one: book.note, { title, note }, sorted(books, 'note'), and not note().title. (In the parts and
// the blocks data/fields.js does it.)
import { KIT } from '../blocks/kitNames.js';
import { scopesOf } from '../blocks/read/scopes.js';
import { parse, textOf, walk } from '../code/parse.js';
import { renameInText } from '../made/expr.js';
import { gives, QUOTED } from '../model/inLogic.js';

/** Code in which the field `from` is called `to`, wherever one of a thing may be meant. As it is when it can't be read. */
export function renameFieldInCode(code, from, to) {
  const { tree } = parse(code);
  if (!tree) return code;
  const { of } = scopesOf(tree);
  const isKits = (node) => node?.type === 'Identifier' && KIT.has(node.name) && (!of.get(node) || of.get(node).kind === 'import');
  const changes = [];
  const put = ({ start, end }, insert) => changes.push({ start, end, insert });
  walk(tree, (node, parents) => {
    const parent = parents.at(-1);
    if (node.type === 'MemberExpression' && !isKits(node.object)) {
      if (!node.computed && node.property.name === from) put(node.property, to);
      else if (node.computed && textOf(node.property) === from) put(node.property, `'${to}'`);
    } else if (node.type === 'Property' && !node.computed && (node.key.name ?? node.key.value) === from) {
      // (What goes along with a text, or says how a question is asked, has names of its own.)
      if (parents.at(-2)?.type === 'CallExpression' && isKits(parents.at(-2).callee)) return;
      if (node.shorthand) put({ start: node.key.start, end: node.key.start }, `${to}: `);
      else put(node.key, to);
    } else if (parent?.type === 'CallExpression' && isKits(parent.callee) && parent.arguments.indexOf(node) > 0 && textOf(node) === from) put(node, `'${to}'`);
  });
  const now = changes.sort((a, b) => b.start - a.start).reduce((all, { start, end, insert }) => all.slice(0, start) + insert + all.slice(end), code);
  // (Words that the code shows about a thing: toast('{note} is gone').)
  const isOwn = (text, at) => /^['"].*\{/.test(text) && !gives(now.slice(at + text.length, at + text.length + 500), from);
  return now.replace(QUOTED, (text, at) => (isOwn(text, at) ? text[0] + renameInText(text.slice(1, -1), from, to) + text[0] : text));
}
