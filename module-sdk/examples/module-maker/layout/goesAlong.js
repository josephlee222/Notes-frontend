// What goes along with a part that is saved as one's own, in words (see takePart() in model/own.js for what there is to say).
import { commas, t, tn } from 'notes-kit';
import { sizeText } from '../details/files.js';
import { tileOf } from '../model/catalogue.js';
import { allParts } from '../model/project.js';
import { screenTitle } from '../ui/screenTitle.js';

const MOST = 40; // letters of a name
/** What a part would be called: by its own words, by the first heading in it, or by what it is. (Words with data in them are only half of what one reads there.) */
export function titleFor(part) {
  const kind = t(tileOf(part).name);
  const says = ({ props: { text, label, words, hint } }) => [text, label, words, hint].map((one) => (typeof one === 'string' ? one.replace(/\s+/g, ' ').trim() : '')).find((one) => /\p{L}/u.test(one) && !/\{[^{}]*\}/.test(one));
  const words = says(part) || allParts(part.parts).filter(({ type }) => type === 'heading' || type === 'text').map(says).find(Boolean) || kind;
  const letters = [...words];
  return letters.length > MOST ? `${letters.slice(0, MOST - 1).join('').trimEnd()}…` : words;
}

/** What data starts with, in one line: Dune, Emma, Ulysses and 3 more. */
export const startWords = ({ words, more }) => (more ? t('{words} and {n} more', { words: commas(words), n: more }) : commas(words));

/**
 * [{ id, title, text, isOn? }]: what comes, in this order. isOn: it can be left out, with the option `id` of takePart(). all: what comes with everything that there is; now: with what was
 * chosen; part: the one that is saved.
 */
export function goesAlong(project, part, { all, now, options }) {
  const { brings } = now;
  const kind = t(tileOf(part).name);
  const { screens, starts } = all.brings;
  const pictures = brings.pictures.reduce((sum, one) => sum + one.size, 0);
  return [
    { id: 'part', title: brings.parts ? tn(brings.parts, '{part} with {n} component', '{part} with {n} components', { part: kind }) : kind },
    (brings.blocks || brings.lines) && {
      id: 'does', title: t('Actions'),
      text: brings.blocks ? tn(brings.blocks, '{n} set of blocks', '{n} sets of blocks') : tn(brings.lines, '{n} line of code', '{n} lines of code'),
    },
    brings.data.length && { id: 'data', title: t('Variables'), text: commas(brings.data) },
    brings.functions.length && { id: 'functions', title: t('Shared functions'), text: commas(brings.functions) },
    screens.length && {
      id: 'screens', isOn: options.screens,
      title: screens.length > 1 ? tn(screens.length, '{n} screen', '{n} screens') : t('Screen “{name}”', { name: screenTitle(project, screens[0]) }),
      text: screens.length > 1 ? commas(screens.map((name) => screenTitle(project, name))) : t('Opened by this component'),
    },
    brings.pictures.length && { id: 'pictures', title: tn(brings.pictures.length, '{n} image', '{n} images'), text: sizeText(pictures) },
    brings.files.length && { id: 'files', title: t('Files'), text: commas(brings.files) },
    brings.languages.length && { id: 'words', title: tn(brings.languages.length, '{n} translation', '{n} translations') },
    starts.length && { id: 'start', isOn: options.start, title: t('Default values'), text: starts.map((one) => t('“{name}”: {words}', { name: one.name, words: startWords(one) })).join(' · ') },
  ].filter(Boolean);
}
