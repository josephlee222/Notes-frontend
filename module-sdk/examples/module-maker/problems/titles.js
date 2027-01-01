// What parts, screens and files are called for people, in lists that say where something is. Plain: the checks use it, too.
import { t, tn } from 'notes-kit';
import { kindOf, PLACES } from '../model/catalogue.js';
import { placeOfScreen } from '../model/project.js';

const shorten = (text, most) => {
  const letters = [...text.replace(/\s+/g, ' ').trim()];
  return letters.length > most ? `${letters.slice(0, most - 1).join('').trimEnd()}…` : letters.join('');
};

/** Button “Add a glass”, or only its kind when there are no words on it. Also of a button in the app bar. */
export function partTitle(part, most = 32) {
  const words = [part.label, part.props?.text, part.props?.label, part.props?.words].find((w) => typeof w === 'string' && w.trim());
  const kind = part.type ? t(kindOf(part.type)?.name || part.type) : t('Button in the app bar');
  return words ? t('{kind} “{words}”', { kind, words: shorten(words, most) }) : kind;
}
/** A screen: its title, else what it is. */
export function screenName(project, name) {
  if (name === 'shared') return t('Shared functions');
  const title = project.screens[name]?.title;
  if (title) return shorten(title, 40);
  const place = PLACES.find(({ id }) => project.places[id]?.screens[0] === name);
  return place ? (place.id === 'page' ? t('Main screen') : t(place.name)) : name;
}
/** Going to what a screen or a file does. line, block: what to show there. */
export const atLogic = (project, name, reveal = null) =>
  name === 'shared' || name.includes('.') ? { tab: 'logic', logic: name, asCode: false, reveal } : { tab: 'logic', screen: name, logic: null, asCode: false, reveal };
export const atPart = (screen, part) => ({ tab: 'layout', screen, part });
/** One of the sections of the details, and a field in it. */
export const atDetails = (section, field) => ({ tab: 'details', reveal: { section, field } });

const LANGUAGE_NAMES = { en: () => t('English'), ja: () => t('Japanese'), 'zh-Hans': () => t('Simplified Chinese'), 'zh-Hant': () => t('Traditional Chinese') };
export const languageName = (id) => LANGUAGE_NAMES[id]?.() ?? id;
export const placeName = (project, screen) => t(PLACES.find((p) => p.id === placeOfScreen(project, screen))?.name || '');
/** One of usesOf() in words: Button “Add a glass”; Main screen (3 blocks); week.js (line 4). */
export function titleOfUse(project, { kind, name, part, count }) {
  if (kind === 'part' || kind === 'bar') return partTitle(part);
  const where = name.includes('.') ? name : screenName(project, name);
  if (kind === 'blocks') return t('{screen} ({blocks})', { screen: where, blocks: tn(count, '{n} block', '{n} blocks') });
  if (kind === 'code') return t('{screen} ({blocks})', { screen: where, blocks: tn(count, '{n} line of code', '{n} lines of code') });
  return where;
}
