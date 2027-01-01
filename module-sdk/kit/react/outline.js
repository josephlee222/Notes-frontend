// The app bar is drawn by the app, which takes icons as outlines only.
import { outlineFrom } from '../shapes.js';

const found = new WeakMap();

/** The outline of one of MUI's icons, or what is one already. */
export function outlineOf(icon) {
  if (icon == null || typeof icon === 'string') return icon;
  const Own = icon.$$typeof && icon.props ? icon.type : icon; // (<Add />, or Add)
  if (found.has(Own)) return found.get(Own);
  // (They are all made the same way: a memo of a function that gives <SvgIcon> with the paths in it.)
  const drawn = Own.type?.render?.({}, null);
  const path = outlineFrom([drawn?.props.children].flat().filter((part) => part?.props));
  if (!path) throw new Error('An icon in the app bar is one of @mui/icons-material, or the outline of one (the `d` of a path in a box of 24 by 24)');
  found.set(Own, path);
  return path;
}
