// The gallery of a module, as far as the app and the module tell each other about it. itemToShare(): what it wants to share (gallery.share in bridge.js), as it goes
// on to the window where the person is asked (GalleryShare.jsx). The server checks all of it again; what only the module can have done wrong is said to the module here, and not to the person there. pageContext(): what its page is to show.

/** The longest title and description that the server keeps. */
export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 500;
// And how much of the rest, in KB. (Sent all the same, the person would wait for it, and then hear that it is too much.)
const CARD_MAX = 6;
const CONTENT_MAX = 300;
const LANGUAGES_MAX = 30;
const KIND = /^[a-z][a-z0-9-]{0,19}$/;
const ID = /^[\w-]{1,64}$/;
const TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/; // a language, as the server knows them

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => v == null || typeof v === 'string';
const areTags = (v) => v.length <= LANGUAGES_MAX && v.every((tag) => typeof tag === 'string' && TAG.test(tag));
const areTexts = (v) => v == null || (isObject(v) && areTags(Object.keys(v)) && Object.values(v).every((text) => typeof text === 'string'));
/** The first letters of a text. (Not half of one that is written as two.) */
const first = (text, most) => Array.from((text || '').trim()).slice(0, most).join('');
/** The same of each. `own` is the language of the text that the person sees in the field, and may change: nobody is to get another one in that. */
const firsts = (texts, most, own) => Object.fromEntries(Object.entries(texts || {}).filter(([tag]) => tag !== own).map(([tag, text]) => [tag, first(text, most)]));
/** As JSON keeps it. */
function plain(value, name, most) {
  let text;
  try {
    text = JSON.stringify(value);
  } catch {
    // (A number that JSON doesn't know, or something that is in itself.)
  }
  if (text === undefined || text === 'null') throw new Error(`"${name}" must be JSON`);
  if (new Blob([text]).size > most * 1024) throw Object.assign(new Error(`"${name}" can have up to ${most} KB`), { code: 'too_big' });
  return JSON.parse(text);
}

/** Whether this can be the id of something in a gallery. (The names that modules have for theirs look the same: `key`.) */
export const isItemId = (id) => typeof id === 'string' && ID.test(id);

/** The context of a page (see bridge.js): /m/<module>?gallery=<id> has it show this one. */
export function pageContext(search) {
  const id = new URLSearchParams(search).get('gallery');
  return isItemId(id) ? { gallery: id } : {};
}

/** Throws an Error that says what is wrong. (code: 'too_big' when it is only too much.) */
export function itemToShare(given) {
  const { id, key, kind, title, title_localized, description, description_localized, languages, card, content } = given || {};
  if (id != null && !isItemId(id)) throw new Error('"id" must be one that the person shared');
  if (key != null && !isItemId(key)) throw new Error('"key" must be up to 64 of a-z, A-Z, 0-9, _ and -');
  if (typeof kind !== 'string' || !KIND.test(kind)) throw new Error('"kind" must be up to 20 of a-z, 0-9 and -');
  if (typeof title !== 'string' || !title.trim() || !isText(description)) throw new Error('"title" and "description" must be text, and "title" not empty');
  if (!areTexts(title_localized) || !areTexts(description_localized)) throw new Error('"title_localized" and "description_localized" must be like { "ja": "…" }');
  if (languages != null && !(Array.isArray(languages) && areTags(languages))) throw new Error('"languages" is a list like ["en", "ja"]');
  if (card != null && !isObject(card)) throw new Error('"card" must be an object');
  return {
    ...(id != null && { id }),
    ...(key != null && { key }),
    kind,
    title: first(title, TITLE_MAX),
    title_localized: firsts(title_localized, TITLE_MAX, languages?.[0]),
    description: first(description, DESCRIPTION_MAX),
    description_localized: firsts(description_localized, DESCRIPTION_MAX, languages?.[0]),
    languages: [...new Set(languages)],
    card: plain(card || {}, 'card', CARD_MAX),
    content: plain(content, 'content', CONTENT_MAX),
  };
}
