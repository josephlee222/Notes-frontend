// Finds the translations in whatever was pasted: JSON as it was asked for, with words around it, in ``` fences, in several pieces, with commas too many or too few,
// curly quotes, or cut off in the middle.
import { readLoosely } from './loosely.js';

const ALIKE = { jp: 'ja', jpn: 'ja', japanese: 'ja', 日本語: 'ja', english: 'en', zh: 'zh-Hans', chinese: 'zh-Hans', simplifiedchinese: 'zh-Hans', chinesesimplified: 'zh-Hans', 简体中文: 'zh-Hans', 简体: 'zh-Hans', traditionalchinese: 'zh-Hant', chinesetraditional: 'zh-Hant', 繁體中文: 'zh-Hant', 繁體: 'zh-Hant', 繁体中文: 'zh-Hant' };
/** The language that a key stands for: 'zh-TW', 'Japanese' and '日本語', too. Null when it is none. */
export function languageIn(key) {
  const plain = String(key).trim();
  const known = ALIKE[plain.toLowerCase().replace(/[\s()（）_-]/g, '')];
  if (known) return known;
  if (!/^[a-z]{2,3}(?:[-_][a-z0-9]{2,8})*$/i.test(plain)) return null;
  try {
    const { language, script } = new Intl.Locale(plain.replaceAll('_', '-')).maximize();
    return language === 'zh' ? `zh-${script}` : language;
  } catch {
    return null;
  }
}

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const strict = (text) => {
  try {
    const value = JSON.parse(text);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
};
/** Every { … } that stands in a text. */
function objectsIn(text) {
  const all = strict(text.trim());
  if (all) return [all];
  const fenced = [...text.matchAll(/```[^\n`]*\n([\s\S]*?)(?:```|$)/g)].map((m) => strict(m[1].trim()));
  if (fenced.length && fenced.every(Boolean)) return fenced;
  const out = [];
  // (A "{" in the words around it, such as {count}, has no quote after it.)
  const start = /\{\s*(?:\/[/*][^\n]*\s*)?["“”„'‘「『]/g;
  for (let m; (m = start.exec(text)); ) {
    const { value, end } = readLoosely(text, m.index);
    out.push(value);
    start.lastIndex = Math.max(end, m.index + 1);
  }
  return out;
}

/** [{ language, text, word }] of an answer. otherwise: the language of texts that stand there without one. */
export function readAnswer(answer, otherwise = null) {
  const source = String(answer ?? '').replace(/^\uFEFF/, '').replace(/[\u200B\u2060]/g, '').replace(/\u00A0/g, ' ');
  const entries = [];
  const add = (object, language) => {
    for (const [key, value] of Object.entries(object)) {
      const own = isObject(value) ? languageIn(key) : null;
      if (own) add(value, own);
      // ({ "translations": { "ja": … } }, and { "Add a glass": { "ja": "…" } }, the other way round.)
      else if (isObject(value)) {
        const turned = Object.entries(value).filter(([k, v]) => typeof v === 'string' && languageIn(k));
        if (turned.length && turned.length === Object.keys(value).length) for (const [k, word] of turned) entries.push({ language: languageIn(k), text: key, word });
        else add(value, language);
      } else if (language) entries.push({ language, text: key, word: value });
    }
  };
  for (const object of objectsIn(source)) add(object, otherwise);
  return entries;
}
