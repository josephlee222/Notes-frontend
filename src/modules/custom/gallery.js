// The gallery of a module, as far as the app and the module tell each other about it. itemToShare(): what it wants to share (gallery.share in bridge.js), as it goes
// on to the window where the person is asked (GalleryShare.jsx). The server checks all of it again; what only the module can have done wrong is said to the module here, and not to the person there. pageContext(): what its page is to show.

/** The longest title and description that the server keeps. */
export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 500;
const KIND = /^[a-z][a-z0-9-]{0,19}$/;
const ID = /^[\w-]{1,64}$/;
const TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/; // a language, as the server knows them

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => v == null || typeof v === 'string';
const areTexts = (v) => v == null || (isObject(v) && Object.entries(v).every(([tag, text]) => TAG.test(tag) && typeof text === 'string'));
/** The first letters of a text. (Not half of one that is written as two.) */
const first = (text, most) => Array.from((text || '').trim()).slice(0, most).join('');
const firsts = (texts, most) => Object.fromEntries(Object.entries(texts || {}).map(([tag, text]) => [tag, first(text, most)]));

/** The context of a page (see bridge.js): /m/<module>?gallery=<id> has it show this one. */
export function pageContext(search) {
  const id = new URLSearchParams(search).get('gallery');
  return ID.test(id ?? '') ? { gallery: id } : {};
}

/** Throws an Error that says what is wrong. */
export function itemToShare(given) {
  const { id, kind, title, title_localized, description, description_localized, languages, card, content } = given || {};
  if (id != null && (typeof id !== 'string' || !ID.test(id))) throw new Error('"id" is that of something the person shared before');
  if (!KIND.test(kind)) throw new Error('"kind" must be a word of up to 20 lower case letters, digits or dashes');
  if (typeof title !== 'string' || !title.trim() || !isText(description)) throw new Error('"title" and "description" must be text, and a title there has to be');
  if (!areTexts(title_localized) || !areTexts(description_localized)) throw new Error('"title_localized" and "description_localized" hold a text for each language: { "ja": "…" }');
  if (languages != null && !(Array.isArray(languages) && languages.every((tag) => TAG.test(tag)))) throw new Error('"languages" is a list like ["en", "ja"]');
  if (card != null && !isObject(card)) throw new Error('"card" must be an object');
  let plain;
  try {
    plain = JSON.parse(JSON.stringify({ card: card || {}, content }));
  } catch {
    // (A number that JSON doesn't know, or something that is in itself.)
  }
  if (plain?.content == null) throw new Error('"content" must be JSON, and something');
  return {
    ...(id != null && { id }),
    kind,
    title: first(title, TITLE_MAX),
    title_localized: firsts(title_localized, TITLE_MAX),
    description: first(description, DESCRIPTION_MAX),
    description_localized: firsts(description_localized, DESCRIPTION_MAX),
    languages: [...new Set(languages)],
    ...plain,
  };
}
