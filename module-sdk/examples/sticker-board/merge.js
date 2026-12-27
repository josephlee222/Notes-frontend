// A thing that was changed in two places, or in two steps: what each of them changed about it holds, as long as it isn't the same.

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The lines of a drawing are told from its middle, so these go together. */
const LINES = ['strokes', 'x', 'y', 'w', 'h'];

/**
 * What a thing `is`, with the change done to it that made `to` out of `from`: what became something else also becomes that here, unless
 * it is something else here already. null is a thing that isn't there. Gives `is` itself when nothing changes.
 */
export function onto(is, from, to) {
  if (!from || !to) return !is === !from ? to : is;
  if (!is) return is;
  const kept = (name) => same(is[name], from[name]);
  let names = [...new Set([...Object.keys(from), ...Object.keys(to)])].filter((name) => !same(from[name], to[name]));
  const lines = names.includes('strokes');
  if (lines && !['strokes', 'turn', 'size', 'flip'].every(kept)) names = names.filter((name) => !LINES.includes(name));
  // (Where lines were added on one side, the middle is another one there: so what the other side did is how far it went.)
  const byWay = lines || !kept('strokes');
  names = names.filter((name) => kept(name) || (byWay && (name === 'x' || name === 'y')));
  if (!names.length) return is;
  const next = { ...is };
  for (const name of names) {
    if (to[name] === undefined) delete next[name];
    else if (kept(name)) next[name] = to[name];
    else next[name] = Math.round((is[name] + to[name] - from[name]) * 10) / 10;
  }
  return next;
}
