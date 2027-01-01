// What an icon is made of, as one outline: the app bar and icon() take no more than that.

const NUMBER = '[\\s,]*(-?(?:\\d+\\.?\\d*|\\.\\d+)(?:e-?\\d+)?)';
const FIRST = new RegExp(`^\\s*m${NUMBER}${NUMBER}[\\s,]*`);

/** A path that can stand after another: an "m" at its beginning counts from the corner, but behind another path it would count from where that ends. */
const alone = (d) => d.replace(FIRST, (all, x, y, at) => `M${x} ${y}${/^[-\d.]/.test(d.slice(at + all.length)) ? 'l' : ''}`);
const oval = ({ cx, cy, rx, ry }) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;

/** The `d` of a path that draws these: [{ type: 'path', props: { d } }, { type: 'circle', props: { cx, cy, r } }]. */
export function outlineFrom(shapes) {
  return shapes
    .map(({ type, props }) => {
      const { cx, cy, r, rx = r, ry = r } = props;
      if (Number(props.opacity ?? props.fillOpacity ?? 1) < 1) return ''; // (a hint of something, such as what is missing in a battery: in an outline it would be as dark as the rest)
      if (type === 'path') return alone(props.d);
      return type === 'circle' || type === 'ellipse' ? oval(Object.fromEntries(Object.entries({ cx, cy, rx, ry }).map(([k, v]) => [k, Number(v)]))) : '';
    })
    .join('');
}
