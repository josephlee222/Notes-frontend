// How large text is, for what has to be calculated with it: almost everything else just grows with its rem and em.
import { DEFAULTS, getAppearance } from './appearance';

// The browser's own setting, without what was chosen in the app. (Read once: browsers apply a change of it when the page loads.)
let own;
const ownScale = () => {
  const root = document.documentElement;
  return (own ||= (parseFloat(getComputedStyle(root).fontSize) / 16) * (100 / (parseFloat(root.style.fontSize) || 100)) || 1);
};
/** 1 with normal text, 1.5 with text half as large again. look: see appearance.js. (Not read from the page: paint.js changes
 *  that only once everything is drawn.) */
export const textScale = ({ textSize } = getAppearance()) => (ownScale() * textSize) / 100;

/** Calls fn when the text on the page gets another size, or that of notes another font or line spacing (paint.js), before the
 *  browser draws it. Returns what ends that. */
export function watchText(fn) {
  const { style } = document.documentElement;
  const now = () => ['font-size', 'font-variant-ligatures', '--note-font', '--note-leading'].map((name) => style.getPropertyValue(name)).join();
  let was = now();
  const changes = new MutationObserver(() => was !== (was = now()) && fn());
  changes.observe(document.documentElement, { attributeFilter: ['style'] });
  return () => changes.disconnect();
}

/** The font of notes and of their cards, by its name in fonts/list.js. */
const noteFontOf = ({ font, noteFont }) => (noteFont === DEFAULTS.noteFont ? font : noteFont);
const WIDER = { system: 1.05, inter: 1.04, nunito: 1.1, atkinson: 1.06, opendyslexic: 1.7, literata: 1.11, jetbrains: 1.3, handwriting: 0.9 };
/** How wide the letters of a font are, where Roboto's are 1, in the same text size. */
export const fontWidth = (font) => WIDER[font] || 1;
/** The same for the font of notes. */
export const letterWidth = (look = getAppearance()) => fontWidth(noteFontOf(look));
/** Another text when cards get taller or lower. */
export const cardText = (look = getAppearance()) => `${look.textSize} ${noteFontOf(look)}`;

/** How many columns of cards fit where `columns` do with normal text: with large text, or very wide letters, fewer, or words
 *  break in the middle. */
export const columnsForText = (columns, look) => Math.max(1, Math.round(columns / textScale(look) / Math.max(1, letterWidth(look) - 0.3)));
