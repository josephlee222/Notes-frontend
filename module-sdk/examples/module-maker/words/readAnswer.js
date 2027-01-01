// Finds the translations in whatever was pasted: JSON as it was asked for, with words around it, in ``` fences, in several pieces, with commas too many or too few,
// curly quotes, or cut off in the middle.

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

const QUOTES = { '"': '"”“', '“': '”“"', '”': '”"', '„': '“”"', "'": "'’", '‘': "’'", '「': '」', '『': '』' };
const AFTER = /[\s,:}\]，：]/;
/**
 * JSON, read with a kind eye: { value, end } from a "{" on. A text goes on until a quote that something of the JSON follows, so quotes inside one do no harm. What is
 * cut off gives what was there until then.
 */
export function readLoosely(source, from = 0) {
  let at = from;
  const space = () => {
    for (;;) {
      const gap = /^(?:[\s,，]+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)/.exec(source.slice(at, at + 2000));
      if (!gap) return;
      at += gap[0].length;
    }
  };
  function words() {
    const ends = QUOTES[source[at++]];
    let out = '';
    for (; at < source.length; at++) {
      const c = source[at];
      if (c === '\\' && at + 1 < source.length) {
        const next = source[++at];
        if (next === 'u' && /^[0-9a-f]{4}$/i.test(source.slice(at + 1, at + 5))) {
          out += String.fromCharCode(parseInt(source.slice(at + 1, at + 5), 16));
          at += 4;
        } else out += { n: '\n', t: '\t', r: '', b: '', f: '' }[next] ?? next;
      } else if (ends.includes(c) && (at + 1 >= source.length || AFTER.test(source[at + 1]))) {
        // (A comma inside a text comes after a quote, too: then no other quote follows.)
        const rest = source.slice(at + 1, at + 200).trimStart();
        if (!rest || /^(?:[:}\]：]|[,，]\s*(?:["“”„'‘「『}\]]|\/[/*]|$)|["“„'‘「『])/.test(rest)) {
          at++;
          return { text: out, whole: true };
        }
        out += c;
      } else out += c;
    }
    return { text: out, whole: false };
  }
  function things() {
    const out = {};
    at++;
    for (;;) {
      space();
      if (at >= source.length) return out;
      if (source[at] === '}' || source[at] === ']') return at++, out;
      let key;
      if (QUOTES[source[at]]) {
        const read = words();
        if (!read.whole) return out;
        key = read.text;
      } else {
        const bare = /^[^\s:：,{}"]+/.exec(source.slice(at, at + 100));
        if (!bare) return out;
        key = bare[0];
        at += key.length;
      }
      space();
      if (source[at] !== ':' && source[at] !== '：') continue;
      at++;
      space();
      if (source[at] === '{') out[key] = things();
      else if (QUOTES[source[at]]) {
        const { text, whole } = words();
        if (whole) out[key] = text;
      } else if (source[at] === '[') {
        things();
      } else {
        const bare = /^[^,}\n]*/.exec(source.slice(at))[0];
        at += bare.length;
      }
    }
  }
  return { value: things(), end: at };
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
