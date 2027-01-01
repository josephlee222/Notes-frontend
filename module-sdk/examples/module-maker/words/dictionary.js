// The common words of an app in its languages, so that nobody has to translate "Save" again. (common.js is made by make-dictionary.mjs.)
import { holes } from '../made/expr.js';
import { saysWords } from '../model/words.js';
import { COMMON } from './common.js';

const LANGUAGES = ['en', 'ja', 'zh-Hans', 'zh-Hant'];
const END = /(?:\.{3}|…|[.:!?。：！？])$/;
// How a sentence ends in each: "Saved." is 保存しました。
const ENDS = { ja: { '.': '。', ':': '：' }, 'zh-Hans': { '.': '。', ':': '：', '!': '！', '?': '？' }, 'zh-Hant': { '.': '。', ':': '：', '!': '！', '?': '？' }, en: { '。': '.', '：': ':', '！': '!', '？': '?' } };
const HOLE = /\{[^{}]*\}/g;
const PLURAL = /\{\s*plural\([^"'(){}]+,\s*(["'])[^"']*\1\s*,\s*(["'])([^"']*)\2\s*\)\s*\}/g;

const split = (text) => {
  const end = END.exec(text)?.[0] ?? '';
  return [text.slice(0, text.length - end.length).trim(), end];
};
/** What a text is found by: without capitals and whatever stands in {…}. */
const keyOf = (text) => text.replace(HOLE, '{}').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').toLowerCase();

let index = null;
/** Every word of every language leads to its line: the English one first, as it has the fewest that mean two things. */
function find(key) {
  if (!index) {
    index = new Map();
    const lines = Object.entries(COMMON).map(([word, words]) => [word, ...words].map((w) => split(w)[0]));
    LANGUAGES.forEach((_, i) => lines.forEach((line) => index.has(keyOf(line[i])) || index.set(keyOf(line[i]), { line, from: i })));
  }
  return index.get(key);
}

/**
 * lookUp('Save', 'ja') is '保存', and lookUp('{count} days left', 'ja') '残り{count}日'; undefined for what isn't known. Capitals and a "." or "…" at the end don't matter.
 * It works from the other languages, too.
 */
export function lookUp(text, language) {
  const to = LANGUAGES.indexOf(language);
  if (to < 0) return undefined;
  const [plain, end] = split(String(text ?? '').trim().replace(PLURAL, '$3'));
  const given = holes(plain);
  if (!plain || given.some(saysWords)) return undefined;
  const found = find(keyOf(plain));
  if (!found || found.from === to) return undefined;
  const names = holes(found.line[found.from]);
  return found.line[to].replace(HOLE, (all) => `{${given[names.indexOf(all.slice(1, -1))]}}`) + (end && (ENDS[language][end] ?? end));
}
