// Text the way search compares it, so that what someone types finds what they mean: without accents ("cafe" is in
// "café"), in small letters, and with the ways Japanese keyboards write one thing in made the same: ＡＢＣ is abc,
// ｶﾀﾛｸﾞ is カタログ, and both kana are hiragana (リンゴ is りんご).

const PLAIN = /^[\0-\x7f]*$/;
const ACCENTS = /[\u0300-\u036f]/g; // (the Japanese voiced marks aren't among them: が stays another letter than か)
// Soft hyphens and the like, which come along with what is copied from web pages.
const UNSEEN = /[\u00ad\u200b\u200c\u200e\u200f\u2060\ufeff]/g;
const KATAKANA = /[\u30a1-\u30f6\u30fd\u30fe]/g;
const hiragana = (c) => String.fromCharCode(c.charCodeAt(0) - 0x60);

export function fold(text) {
  if (PLAIN.test(text)) return text.toLowerCase();
  // (Greek has a small s of its own at the end of a word.)
  return text.normalize('NFKD').replace(ACCENTS, '').replace(UNSEEN, '').normalize('NFC').replace(KATAKANA, hiragana).toLowerCase().replaceAll('ς', 'σ');
}

// Quotes keep words together. Phones turn straight ones into curly ones, and one that isn't closed yet counts as well.
const TERMS = /["“”„]([^"“”„]*)|[^\s"“”„]+/g;
/** What a search looks for, folded: its words, and each "phrase in quotes" as one. All of them have to be found. */
export function searchTerms(query) {
  const terms = [];
  let inside = false; // the text after a closing quote isn't a phrase
  for (const [found, phrase] of fold(query || '').matchAll(TERMS)) {
    if (phrase === undefined) terms.push(found);
    else if (!inside) terms.push(phrase.trim().replace(/\s+/g, ' '));
    else terms.push(...phrase.split(/\s+/));
    inside = phrase !== undefined && !inside;
  }
  return terms.filter(Boolean);
}

/** Tests texts against a search: finder('cafe')('Le Café') is true. An empty one finds everything. */
export function finder(query) {
  const terms = searchTerms(query);
  return (text) => {
    if (!terms.length) return true;
    const folded = fold(text || '');
    return terms.every((term) => folded.includes(term));
  };
}

// One letter with what belongs to it: its accents and voiced marks, or a Korean syllable written in parts.
const LETTERS = /[\u1100-\u115f]+[\u1160-\u11a7]+[\u11a8-\u11ff]*|[^][\u0300-\u036f\u3099\u309a\uff9e\uff9f]*/gu;
/** A text folded, and for every place in that where its letter starts and ends in the text (null: at the same place). */
export function letters(text) {
  if (PLAIN.test(text)) return { folded: text.toLowerCase(), at: null };
  let folded = '';
  const at = [];
  let start = 0;
  for (const [letter] of text.matchAll(LETTERS)) {
    const f = fold(letter);
    for (let i = 0; i < f.length; i++) at.push([start, start + letter.length]);
    folded += f;
    start += letter.length;
  }
  return { folded, at };
}

/** Where the terms are in a text as it is written: [[from, to], ...], in order and never overlapping. */
export function findIn(text, terms) {
  if (!text || !terms.length) return [];
  const { folded, at } = letters(text);
  const found = [];
  for (const term of terms) {
    for (let i = folded.indexOf(term); i >= 0; i = folded.indexOf(term, i + term.length)) {
      const end = i + term.length;
      found.push(at ? [at[i][0], at[end - 1][1]] : [i, end]);
    }
  }
  found.sort((a, b) => a[0] - b[0]);
  return found.reduce((out, [from, to]) => {
    const last = out[out.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
    return out;
  }, []);
}
