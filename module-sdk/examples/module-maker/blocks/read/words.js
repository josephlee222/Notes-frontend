// The words of code as a block has them: t('{n} glasses', { n: data.glasses }) is “{glasses} glasses”, as a block hands over only what it can see by itself. What a {…} stands for
// has to stay the same: where its name means something else in a block, what it stands for is written in its place, or kept under a name in a block of its own before.
import { FUNCTIONS } from '../../made/functions.js';
import { holes, inHoles, withNames } from '../../made/expr.js';
import { isCall, isData, sameTree } from './nodes.js';
import { nameIn } from './says.js';

const HERE = { note: 'note', given: 'given', screen: 'screen' };
const LEVELS = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 };
const isKey = (key) => typeof key === 'string' && /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key);

/** A piece of a tree as a small sum, for a {…} in a text: glasses + 1; null where it can't be said in one. nameOf(one): what something made in the code is called. */
function sumOf(e, nameOf) {
  const level = (one, least) => {
    const text = sumOf(one, nameOf);
    return text && one.k === 'bin' && LEVELS[one.op] < least ? `(${text})` : text;
  };
  if (isData(e)) return isKey(e.key.v) ? e.key.v : null;
  for (const name in HERE) if (isCall(e, name)) return HERE[name];
  switch (e.k) {
    case 'id':
      return e.one ? nameOf(e.one) : null;
    case 'lit':
      return typeof e.v === 'number' ? String(e.v) : typeof e.v === 'string' && !/['"{}\\]/.test(e.v) ? `'${e.v}'` : null;
    case 'get': {
      const from = level(e.from, 3);
      return from && isKey(e.key.v) ? `${from}.${e.key.v}` : null;
    }
    case 'bin': {
      const own = LEVELS[e.op];
      const [a, b] = own ? [level(e.a, own), level(e.b, own + 1)] : [];
      return a && b ? `${a} ${e.op} ${b}` : null;
    }
    case 'call': {
      if (!e.fn.kit || !Object.hasOwn(FUNCTIONS, e.fn.name)) return null;
      const args = e.args.map((one) => sumOf(one, nameOf));
      return args.every(Boolean) ? `${e.fn.name}(${args.join(', ')})` : null;
    }
    default:
      return null;
  }
}

/** Adds words(e, names) to what blocks are made with: the text for a block, or null where that can't be. names: what the block itself gives a meaning to, as {n} in “for the number”. */
export function wordsFor(m) {
  const names = (one) => (m.look(one.name) === one ? one.name : null);
  /** What a name means in a block that stands here. */
  const meansHere = (name) => {
    const one = m.look(name);
    if (one) return m.idOf(name);
    return nameIn(m, name, new Map(m.look('item') ? [['item', m.idOf('item')]] : []));
  };
  m.words = (e, more = []) => {
    const given = new Map(e.given);
    const as = new Map(); // what stood in a {…} -> what stands there now
    let isLost = false;
    for (const hole of holes(e.text)) {
      const now = withNames(hole, (name) => {
        if (more.includes(name)) return undefined;
        const is = nameIn(m, name, given);
        if (sameTree(meansHere(name), is)) return undefined;
        const sum = sumOf(is, names);
        if (sum) return is.k === 'bin' && hole.trim() !== name ? `(${sum})` : sum;
        const kept = m.keepFirst(name, is);
        isLost ||= !kept;
        return kept;
      });
      as.set(hole, now);
    }
    if (isLost) return null;
    const text = inHoles(e.text, (hole) => as.get(hole) ?? hole);
    if (text !== e.text) m.texts.set(e.text, { text, as });
    return text;
  };
}
