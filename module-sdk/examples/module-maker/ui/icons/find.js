// Looking through the icons, and moving about in their grid with the keyboard.
import { ICONS } from './icons.js';

const words = (text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** 'LocalFireDepartment' -> 'Local fire department' */
const spaced = (name) => {
  const text = name.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase();
  return text[0].toUpperCase() + text.slice(1);
};

/**
 * All icons, ready to be found: [{ name, group, d, label, names: words it is called by, find: other words, also: these in the language of the person }].
 * translate(word): a word in that language, or nothing.
 */
export const makeIcons = (translate = () => undefined) =>
  ICONS.map(([name, group, find, d, called]) => {
    const label = called || spaced(name);
    const names = words(`${label} ${spaced(name)}`);
    const other = words(find);
    return { name, group, d, label: translate(label) || label, names, find: other, also: [label.toLowerCase(), ...names, ...other].map(translate).filter(Boolean).map((w) => w.toLowerCase()) };
  });

/** How well one fits what is looked for: 0 is best, Infinity not at all. Each word has to be there, or the beginning of one. */
function rank(icon, wanted) {
  let worst = 0;
  for (const word of wanted) {
    const starts = (w) => w.startsWith(word);
    const at = icon.names[0] === word || icon.label.toLowerCase() === word ? 0 : icon.names.includes(word) ? 1 : icon.names.some(starts) ? 2 : icon.find.includes(word) ? 3 : icon.find.some(starts) ? 4 : icon.also.some((w) => w.includes(word)) ? 1 : Infinity;
    worst = Math.max(worst, at);
  }
  return worst;
}
/** Those that fit, the best first. */
export function findIcons(icons, query) {
  const wanted = words(query);
  if (!wanted.length) return icons;
  return icons
    .map((icon) => [rank(icon, wanted), icon])
    .filter(([at]) => at < Infinity)
    .sort((a, b) => a[0] - b[0])
    .map(([, icon]) => icon);
}

/** Where a key leads in a grid of groups under each other. sizes: how many are in each; columns; at: the place, counted over all of them. The same place when there is no way. */
export function step(sizes, columns, at, key) {
  const all = sizes.reduce((n, size) => n + size, 0);
  if (key === 'Home') return 0;
  if (key === 'End') return all - 1;
  if (key === 'ArrowLeft') return Math.max(0, at - 1);
  if (key === 'ArrowRight') return Math.min(all - 1, at + 1);
  let group = 0;
  let first = 0;
  while (at >= first + sizes[group]) first += sizes[group++];
  const column = (at - first) % columns;
  const row = Math.floor((at - first) / columns);
  const inRow = (from, size, r) => from + Math.min(r * columns + column, size - 1);
  if (key === 'ArrowDown') {
    if (row < Math.floor((sizes[group] - 1) / columns)) return inRow(first, sizes[group], row + 1);
    return group + 1 < sizes.length ? inRow(first + sizes[group], sizes[group + 1], 0) : at;
  }
  if (key === 'ArrowUp') {
    if (row) return at - columns;
    return group ? inRow(first - sizes[group - 1], sizes[group - 1], Math.floor((sizes[group - 1] - 1) / columns)) : at;
  }
  return at;
}
