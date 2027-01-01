// A drawing (plants.js, visitors.js, land.js) on the page.
import { svg } from 'notes-kit';

/** An SVG picture from its box { x, y, width, height } and what is in it, as text that this module made: never what a person wrote. */
export function picture({ x = 0, y = 0, width, height }, inner, name) {
  const node = svg('svg', { viewBox: `${x} ${y} ${width} ${height}`, class: name, 'aria-hidden': 'true' });
  node.innerHTML = inner;
  return node;
}
