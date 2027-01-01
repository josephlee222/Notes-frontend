// The app bar is drawn by the app, which takes icons as outlines only.

const found = new WeakMap();
const circle = ({ cx, cy, r }) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const NUMBER = String.raw`\s*,?\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)`;
const number = (props) => Object.fromEntries(Object.entries(props).map(([k, v]) => [k, Number(v)]));

/** A path that begins with a relative "m" begins where the one before it ended, once they are one: here it begins at the corner, as it does alone. */
function fromZero(d) {
  const start = new RegExp(`^m${NUMBER}${NUMBER}`).exec(d);
  if (!start) return d;
  const rest = d.slice(start[0].length);
  // (More numbers after an "m" are lines, and these still count from there.)
  return `M${start[1]} ${start[2]}${/^\s*,?\s*[-.\d]/.test(rest) ? `l${rest.replace(/^\s*,?\s*/, '')}` : rest}`;
}

/** The outline of one of MUI's icons, or what is one already. */
export function outlineOf(icon) {
  if (icon == null || typeof icon === 'string') return icon;
  const Own = icon.$$typeof && icon.props ? icon.type : icon; // (<Add />, or Add)
  if (found.has(Own)) return found.get(Own);
  // (They are all made the same way: a memo of a function that gives <SvgIcon> with the paths in it.)
  const drawn = Own.type?.render?.({}, null);
  const parts = [drawn?.props.children].flat().filter(Boolean);
  const path = parts.map(({ type, props }) => (type === 'path' ? fromZero(props.d) : type === 'circle' ? circle(number(props)) : '')).join('');
  if (!path) throw new Error('An icon in the app bar is one of @mui/icons-material, or the outline of one (the `d` of a path in a box of 24 by 24)');
  found.set(Own, path);
  return path;
}
