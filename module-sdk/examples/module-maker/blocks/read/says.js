// Words in the tree: t('{n} of {goal}', { n: data.glasses }) with what each {…} stands for, so that it is the same as '{glasses} of {goal}'.
import { parseExpressionAt } from 'acorn';
import { compile, tokens } from '../../made/expr.js';
import { fieldOfType, givenOf, NOTE, TEXT, typeOfData } from '../types.js';
import { call, get, lit, ofKit } from './nodes.js';

/** The functions of the kit that translate what they say by themselves, with what else may stand beside the values that go with it. */
export const SAYS = { t: [], toast: ['undo', 'action'], confirm: ['text', 'ok', 'danger'], ask: ['value', 'label', 'hint', 'ok', 'most'], tell: null, choose: null };

const PIECES = /(\{\{|\}\}|\{[^{}]*\})/;
/** { k: 'words', text, given: [[name, value]], bits: what it is made of }. */
export function wordsOf(c, text, given = []) {
  const bits = [];
  for (const piece of text.split(PIECES).filter(Boolean)) {
    const source = /^\{[^{}]*\}$/.test(piece) ? piece.slice(1, -1) : null;
    const last = bits.at(-1);
    if (source != null && !compile(source).error) bits.push({ k: 'hole', is: sumIn(c, source, new Map(given)) });
    else if (last?.k === 'lit') last.v += piece;
    else bits.push(lit(piece));
  }
  return { k: 'words', text, given, bits, t: TEXT };
}
/** What a name in {…} stands for: first what goes with the text, then a field of the item that does, then the data. */
export function nameIn(c, name, given) {
  const { project, name: file } = c.world;
  if (given.has(name)) return given.get(name);
  const item = given.get('item');
  const type = item && fieldOfType(item.t, name);
  if (type && (item.t.fields || !project.data[name])) return get(item, lit(name), type);
  if (project.data[name]) return get(ofKit('data'), lit(name), typeOfData(project.data[name]));
  if (name === 'note') return call('note', [], NOTE);
  if (name === 'given') return call('given', [], givenOf(project, file));
  return name === 'screen' ? call('screen', [], TEXT) : { k: 'id', name };
}

const SAME = { '==': '===', '!=': '!==' };
/** Signs that JavaScript doesn't have, or that hold other things together there. */
const OWN = new Set(['and', 'or', 'not', 'contains', '=', '!', '&&', '||', '==', '===', '!=', '!==']);
/** A small sum as a tree, with what its names stand for. */
function sumIn(c, source, given) {
  const all = tokens(source);
  const isPart = (i) => (all[i - 1]?.kind === 'sign' && all[i - 1].text === '.') || (all[i + 1]?.kind === 'sign' && all[i + 1].text === '(');
  const names = new Map();
  let own = false;
  const code = all.map(({ kind, text }, i) => {
    if (kind === 'text') return JSON.stringify(text);
    if (kind !== 'sign' && kind !== 'name') return text;
    if (OWN.has(text) || (text === 'if' && isPart(i))) own = true;
    if (kind === 'sign') return SAME[text] || text;
    if (isPart(i) || ['true', 'false', 'null'].includes(text) || OWN.has(text)) return text;
    if (text === 'nothing') return 'null';
    names.set(`$${i}`, nameIn(c, text, given));
    return `$${i}`;
  }).join(' ');
  if (own) return { k: 'js', type: 'sum', bits: { code }, of: [...names.values()] };
  return c.within(names, () => c.expr(parseExpressionAt(code, 0, { ecmaVersion: 'latest' })));
}
