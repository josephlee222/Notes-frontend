// Which translations somebody wants to have, or to have better: the others that are there stay. (An AI app never sees them, and likes to send all texts again.)
import { HEAD, WORDS } from './format.js';

const ABOUT = /translat|language|言語|[訳译譯翻]|[语語]言/i;
const NAMED = { en: /\benglish\b|英[语語文訳]/i, ja: /\bjapanese\b|日本語|日[语語文]/i, 'zh-Hans': /\bchinese\b|中[国國]?[语語文]|[汉漢][语語]|[简簡]/i, 'zh-Hant': /\bchinese\b|中[国國]?[语語文]|[汉漢][语語]|繁/i };
/** Whether a wish is about them: in this language, or in any. A wish that names a language is about no other one. */
export function isAboutWords(wish = '', language = null) {
  const named = Object.keys(NAMED).filter((one) => NAMED[one].test(wish));
  return named.length ? !language || named.includes(language) : ABOUT.test(wish);
}
/** files: the names of those that came. */
export const isOnlyWords = (files) => files.every((file) => file === HEAD || file === WORDS);
