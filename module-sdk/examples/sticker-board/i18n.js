// The module's texts in the app's language (the SDK's connect() says which). As in the app, the English text is the key;
// texts.test.js finds one that has no translation. The names of stickers are in their packs.
import { TEXTS } from './texts.js';

let lang = 'en';
let texts = null;

/** 'en', 'ja', 'zh-Hans' or 'zh-Hant'; anything else reads as English. */
export function setLanguage(id) {
  lang = TEXTS[id] ? id : 'en';
  texts = TEXTS[id] || null;
  document.documentElement.lang = lang;
}

/** t('{name} was added', { name }) */
export const t = (text, vars) => (texts?.[text] || text).replace(/\{(\w+)\}/g, (whole, name) => vars?.[name] ?? whole);
/** The one for this language out of { en, ja, 'zh-Hans', 'zh-Hant' }. */
export const named = (names) => names[lang] || names.en;
export const percent = (n) => new Intl.NumberFormat(lang, { style: 'percent' }).format(n);

/** What to tell people about an error from the app: what it means when we know, else `fallback`. */
export function trouble(e, fallback) {
  if (e?.code === 'rate_limited') return t('That was a lot at once. Wait a minute.');
  if (e?.code === 'storage_full') return t('There is no room left to keep your boards. Delete something first.');
  if (e?.code === 'quota_full') return t("The photo wasn't added: your storage is full.");
  if (e?.code === 'too_big') return t('Pictures can be up to 25 MB.');
  if (e?.code === 'unknown_method') return t('This needs a newer version of the app. Reload it first.');
  if (e?.code === 'not_a_picture') return t('This file is not a picture that can be used here.');
  if (e?.code === 'consent_needed') return t('Allow Sticker board to keep its own data and add pictures first.');
  return fallback;
}
