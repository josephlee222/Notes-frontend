// What may be private in a project that somebody is about to share, and the project as others get it. Plain: nothing of it draws.
import { allBlocks, topBlocks } from '../blocks/edit.js';
import { startOf, textsIn, withoutStarts } from '../model/own.js';
import { partsOf } from '../model/project.js';
import { textsOf } from '../model/words.js';
import { screenName } from '../problems/titles.js';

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
const inBlocks = (saved) => topBlocks(saved).flatMap(allBlocks).flatMap(({ fields, icons }) => textsIn([fields, icons?.comment?.text]));
/** Every text in it, with the name of where it stands. */
function placesIn(project) {
  const called = (name) => screenName(project, name);
  return [
    ...Object.entries(project.data).map(([name, { start }]) => [name, textsIn(start)]),
    ...Object.entries(project.screens).map(([name, screen]) => [called(name), textsIn(screen)]),
    ...Object.entries(project.logic).map(([name, { use, text, blocks }]) => [called(name), use === 'code' ? [text] : inBlocks(blocks)]),
    ...Object.entries(project.files).map(([name, body]) => [name, [body]]),
    [project.name, [project.name, project.summary]],
  ].map(([where, texts]) => [where, texts.filter((text) => !isDrawing(text))]);
}
/** Each once: [{ text, where }] */
function found(places, patterns, fits = () => true) {
  const all = new Map();
  for (const [where, texts] of places) for (const text of texts) for (const pattern of patterns) for (const [whole, piece = whole] of text.matchAll(pattern)) if (fits(piece) && !all.has(piece)) all.set(piece, { text: piece, where });
  return [...all.values()];
}

/** Words, or a long number. (Single numbers and days say nothing about anybody, nor does one of the things that can be picked anyway.) */
const says = (start) => [start].flat().flatMap((one) => (one && typeof one === 'object' ? textsIn({ ...one, id: null }) : [String(one)])).some((text) => /\p{L}|\d{5}/u.test(text));
/** The names of data that starts with something that somebody wrote. */
function startsOf(project) {
  const options = new Set(partsOf(project).flatMap(({ props }) => [props.options, props.columns]).flatMap((all) => (Array.isArray(all) ? all : [])));
  return Object.entries(project.data).filter(([, field]) => says(field.start) && startOf(field).words.length && !(field.kind === 'text' && options.has(field.start))).map(([name]) => name);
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

/** The project as others get it: without who made it, the names of files it came in, what isn't used any more, and, if that is wanted, what its data starts with. */
export function forOthers({ from, ...project }, { start = true } = {}) {
  const starts = start ? [] : startsOf(project);
  const left = from?.filter(({ kind }) => kind !== 'file') || [];
  const now = {
    ...project,
    author: '',
    ...(left.length && { from: left }),
    data: withoutStarts(project.data, (name) => starts.includes(name)),
    logic: Object.fromEntries(Object.entries(project.logic).map(([name, logic]) => [name, { ...logic, ...(logic.use === 'code' ? { blocks: null } : { text: '' }) }])),
  };
  const used = new Set(textsOf(now).map(({ text }) => text));
  return { ...now, words: Object.fromEntries(Object.entries(now.words).map(([l, all]) => [l, Object.fromEntries(Object.entries(all).filter(([text]) => used.has(text)))])) };
}
