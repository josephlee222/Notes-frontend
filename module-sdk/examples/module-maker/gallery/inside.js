// What may be private in a project that somebody is about to share, and the project as others get it. Plain: nothing of it draws.
import { t } from 'notes-kit';
import { allBlocks, topBlocks } from '../blocks/edit.js';
import { bare } from '../model/bare.js';
import { placeOf } from '../model/catalogue.js';
import { bytesOf } from '../model/generate.js';
import { startOf, textsIn, withoutStarts } from '../model/own.js';
import { mapBlocks, partsOf } from '../model/project.js';
import { textsOf } from '../model/words.js';
import { languageName, screenName } from '../problems/titles.js';
import { base64 } from '../state/packed.js';

/** What looks like a key or a password. Where only a piece of it is that, it stands in the brackets. */
const KEYS = [
  /\b(?:[spr]k[-_]|gh[pousr]_|github_pat_|xox[abprs]-|AKIA|AIza)[\w-]{14,}/g,
  /\beyJ[\w-]{10,}\.[\w-]{10,}/g,
  /-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----/g,
  /\b(?:bearer|basic)\s+([\w.~+/=-]{12,})/gi,
  /\bhttps?:\/\/[^\s/:@'"`]{1,80}:([^\s/@'"`]{3,80})@/g,
  /[?&][\w-]{0,20}(?:key|token|secret|passw(?:or)?d|signature|sig)=([^&\s'"`{$]{6,})/gi,
  /\b\w{0,20}(?:passw(?:or)?d|passphrase|secret|token|api_?key)\w{0,20}['"]?\s*[:=]\s*['"`]([^'"`\s]{6,})['"`]/gi,
  // Long, with capitals, small letters and numbers all mixed up (a name may end with a number); or nothing but numbers from 0 to f.
  /(?<![\w/.-])(?=(?:[A-Za-z_-]{0,40}\d+[A-Za-z_-]){2})(?=[\w-]*[a-z])(?=[\w-]*[A-Z])[\w-]{24,}(?![\w-])/g,
  /(?<![\w-])(?=[a-f]*\d)[\da-f]{32,}(?![\w-])/gi,
];
const MAIL = /(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63})+/g;
const isMadeUp = (mail) => /@(?:[\w-]+\.)*example(?:\.\w+)?$/i.test(mail);

const isDrawing = (text) => /^(?:data:|[Mm]-?[\d.]+[\s,.\d-])/.test(text); // a picture, or the outline of an icon
const inBlocks = (saved) => topBlocks(saved).flatMap(allBlocks).flatMap(({ fields }) => textsIn(fields));
/** Every text that goes along, with the name of where it stands. */
function placesIn(project) {
  const made = forOthers(project);
  const called = (name) => screenName(project, name);
  return [
    ...Object.entries(made.data).map(([name, { start }]) => [name, textsIn(start)]),
    ...Object.entries(made.screens).map(([name, screen]) => [called(name), textsIn(screen)]),
    ...Object.entries(made.logic).map(([name, { use, text, blocks }]) => [called(name), use === 'code' ? [text] : inBlocks(blocks)]),
    ...Object.entries(made.files).map(([name, body]) => [name, [body]]),
    ...Object.entries(made.places).map(([id, { title, template }]) => [t(placeOf(id).name), textsIn([title, template])]),
    ...Object.entries(made.words).map(([l, words]) => [languageName(l), Object.values(words)]),
    [t('Websites'), made.network],
    [project.name, [project.name, project.summary]],
  ].map(([where, texts]) => [where, texts.filter((text) => !isDrawing(text))]);
}
/** Each once: [{ text, where }] */
function found(places, patterns, fits = () => true) {
  const all = new Map();
  for (const [where, texts] of places) for (const text of texts) for (const pattern of patterns) for (const [whole, piece = whole] of text.matchAll(pattern)) if (fits(piece) && !all.has(piece)) all.set(piece, { text: piece, where });
  return [...all.values()];
}

/** Words, a long number, or a list of anything. (Single numbers and days say nothing about anybody, nor do numbers that are only there while it is open, nor one of the things that can be picked anyway.) */
function says({ start, keep }) {
  const all = [start].flat().flatMap((one) => (one && typeof one === 'object' ? Object.entries(one).filter(([key]) => key !== 'id').flatMap(([, value]) => value) : [one]));
  return all.some((one) => /\p{L}|\d{5}/u.test(typeof one === 'boolean' ? '' : one)) || (Array.isArray(start) && keep !== 'open' && all.some((one) => (typeof one === 'string' ? one.trim() : one)));
}
/** The names of data that starts with something that somebody wrote. */
function startsOf(project) {
  const options = new Set(partsOf(project).flatMap(({ props }) => [props.options, props.columns]).flatMap((all) => (Array.isArray(all) ? all : [])));
  return Object.entries(project.data).filter(([, field]) => says(field) && startOf(field).words.length && !(field.kind === 'text' && options.has(field.start))).map(([name]) => name);
}

/**
 * { starts: [{ name, words, more }]   data and what it starts with, see startOf()
 *   keys, mails: [{ text, where }]    what looks like a key or a password, and addresses of e-mail
 *   sites: [address]                  the websites that it uses
 *   pictures: [{ name, url }] }
 */
export function insideOf(project) {
  const places = placesIn(project);
  return {
    starts: startsOf(project).map((name) => ({ name, ...startOf(project.data[name]) })),
    keys: found(places, KEYS),
    mails: found(places, [MAIL], (mail) => !isMadeUp(mail)),
    sites: project.network,
    pictures: Object.entries(project.pictures).map(([name, url]) => ({ name, url })),
  };
}
export const isPrivate = (inside) => Object.values(inside).some((all) => all.length > 0);

const without = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)));
/** What is written on blocks and beside them is only for whoever wrote it. */
const withoutComments = (saved) => mapBlocks(saved && without(saved, 'workspaceComments'), (block) => without(block, 'icons'));
/** Called as the module, or by its id: both are only in the item (share.js), as the person wants to have it called there. */
const withoutName = (place, { id, name }) => without(place, place.title === name && 'title', place.language === id && 'language');
/** A picture without where and when it was taken. */
function bareUrl(url) {
  const bytes = bytesOf(url);
  const now = bare(bytes);
  return now === bytes ? url : `${/^data:[^;,]*/.exec(url)[0]};base64,${base64(now)}`;
}
const each = (object, fn) => Object.fromEntries(Object.entries(object).map(([name, value]) => [name, fn(value)]));

/**
 * The project as others get it: without what it is called and for, who made it, what is written on its blocks, the names of files it came in, what isn't used any more, and, if that is
 * wanted, what its data starts with.
 */
export function forOthers(project, { start = true } = {}) {
  const starts = start ? [] : startsOf(project);
  const from = project.from?.filter(({ kind }) => kind !== 'file') || [];
  const now = {
    ...without(project, 'id', 'name', 'summary', 'from'),
    author: '',
    ...(from.length && { from }),
    data: withoutStarts(project.data, (name) => starts.includes(name)),
    places: each(project.places, (place) => withoutName(place, project)),
    screens: each(project.screens, (screen) => (screen.title === project.name ? { ...screen, title: '' } : screen)), // (it is the same there)
    logic: each(project.logic, (logic) => (logic.use === 'code' ? { ...logic, blocks: null } : { ...logic, blocks: withoutComments(logic.blocks), text: '' })),
    pictures: each(project.pictures, bareUrl),
  };
  const used = new Set(textsOf(now).map(({ text }) => text));
  return { ...now, words: each(now.words, (all) => Object.fromEntries(Object.entries(all).filter(([text]) => used.has(text)))) };
}
