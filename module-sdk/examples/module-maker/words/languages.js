// What the languages are called, in themselves: that is how people find their own.
import { t } from 'notes-kit/react';
import { WRITING } from '../../../../src/i18n/writing.js';

/** The one to try a layout with: words/stretch.js makes it out of the module's own texts. */
export const LONG = 'x-long';
const NAMES = { en: ['English', 'English'], ja: ['日本語', '日本語'], 'zh-Hans': ['简体中文', '简体'], 'zh-Hant': ['繁體中文', '繁體'] };

/** '简体中文' */
export const languageName = (language) => (language === LONG ? t('Long words test') : (NAMES[language]?.[0] ?? language));
/** '简体', for where there is little room. */
export const shortName = (language) => (language === LONG ? t('Long words') : (NAMES[language]?.[1] ?? language));
/** Chinese and Japanese share characters that are not drawn the same: text in a language has its `lang`, and its fonts before those of the page. */
export const written = (language) => (WRITING[language]?.fonts ? { fontFamily: `Roboto, "Noto Sans", ${WRITING[language].fonts}, system-ui, sans-serif` } : {});
