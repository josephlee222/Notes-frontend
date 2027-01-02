// For the list of fonts in Settings: each name is drawn in its own font at once, without fetching the files of all of them.
// names.json has only the letters for that (scripts/fontNames.py makes it).
import { familiesOf } from './list';
import { metricsOf } from './load';
import NAMES from './names.json';

// (Of any weight, or a browser would make a bold one of it.)
const ruleOf = ([id, { name, woff2 }]) =>
  `@font-face{font-family:"${name} Name";font-weight:1 1000;font-display:block;src:url("data:font/woff2;base64,${woff2}")format("woff2");${metricsOf(id)}}`;

let style;
/** A list of families in which the name of a font (FONTS[id].name) and "Aa" are drawn in that font. */
export function nameFont(id) {
  if (!style) {
    style = document.createElement('style');
    style.textContent = Object.entries(NAMES).map(ruleOf).join('\n');
    document.head.append(style);
  }
  return [NAMES[id] && `"${NAMES[id].name} Name"`, familiesOf(id)].filter(Boolean).join(', ');
}
