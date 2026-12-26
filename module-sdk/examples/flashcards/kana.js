// Japanese as people type it: readings above words, kana, and Latin letters for people without a Japanese keyboard.

/** 漢字[かんじ]: a word with its reading. The reading belongs to the characters before it that aren't kana; with a space
 *  before the word, to all of it. */
const READING = /(?:(^|[\s\u3000])([^\s\u3000[\]]+)|([\u3005-\u3007\u303b\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{3ffff}]+))\[([\u3040-\u30ff・]+)\]/gu;
const HAN = /[\u3005-\u3007\u303b\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{3ffff}]/u;

/** A text in parts: words, and { word, reading }. */
export function readings(text) {
  if (!text.includes('[')) return [text];
  const out = [];
  let at = 0;
  for (const m of text.matchAll(READING)) {
    const [whole, space, spaced, han, reading] = m;
    let word = han || spaced;
    let before = text.slice(at, m.index) + (space || '');
    if (spaced && !HAN.test(spaced)) continue; // (something else in brackets)
    // お茶[ちゃ]: only the part from the first of its characters has the reading.
    if (spaced) {
      const from = spaced.search(HAN);
      before += spaced.slice(0, from);
      word = spaced.slice(from);
    }
    if (before) out.push(before);
    out.push({ word, reading });
    at = m.index + whole.length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}
export const withoutReadings = (text) => readings(text).map((p) => p.word || p).join('');
export const onlyReadings = (text) => readings(text).map((p) => p.reading || p).join('');

/** カタカナ as ひらがな. */
export const hiragana = (text) => text.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

const ROWS = {
  あ: 'a i u e o', か: 'ka ki ku ke ko', さ: 'sa shi su se so', た: 'ta chi tsu te to', な: 'na ni nu ne no', は: 'ha hi fu he ho', ま: 'ma mi mu me mo',
  ら: 'ra ri ru re ro', が: 'ga gi gu ge go', ざ: 'za ji zu ze zo', だ: 'da ji zu de do', ば: 'ba bi bu be bo', ぱ: 'pa pi pu pe po',
};
const KANA = {
  あ: 'あいうえお', か: 'かきくけこ', さ: 'さしすせそ', た: 'たちつてと', な: 'なにぬねの', は: 'はひふへほ', ま: 'まみむめも',
  ら: 'らりるれろ', が: 'がぎぐげご', ざ: 'ざじずぜぞ', だ: 'だぢづでど', ば: 'ばびぶべぼ', ぱ: 'ぱぴぷぺぽ',
};
const LATIN = { や: 'ya', ゆ: 'yu', よ: 'yo', わ: 'wa', を: 'o', ん: 'n', ゔ: 'vu', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
for (const row of Object.keys(KANA)) ROWS[row].split(' ').forEach((sound, i) => (LATIN[KANA[row][i]] = sound));
const SMALL = { ゃ: 'ya', ゅ: 'yu', ょ: 'yo' };

/** Kana in Latin letters: きょう -> kyou, がっこう -> gakkou. Null when there is something else in the text. */
export function romaji(text) {
  let out = '';
  let twice = false;
  for (const c of hiragana(text)) {
    if (c === 'っ') twice = true;
    else if (c === 'ー') out += out.at(-1) || '';
    else if (SMALL[c]) out = /(?:sh|ch|j)i$/.test(out) ? out.slice(0, -1) + SMALL[c][1] : out.replace(/i$/, '') + SMALL[c];
    else if (/[ぁぃぅぇぉ]/.test(c) && /[^aiueo]?[aiueo]$/.test(out)) out = out.slice(0, -1) + LATIN[c]; // ファ, ティ
    else if (LATIN[c]) {
      out += (twice ? LATIN[c][0].replace('c', 't') : '') + LATIN[c];
      twice = false;
    } else if (/[\s・、。！？~〜]/.test(c)) continue;
    else return null;
  }
  return out;
}
/** Latin letters as people type Japanese in them, one way for all: Hepburn and the keyboard's spellings, long vowels
 *  written or not. */
export const sameSound = (latin) =>
  latin
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’\s-]/g, '')
    .replace(/sy|shy/g, 'sh').replace(/si/g, 'shi').replace(/(?:ty|cy|chy)/g, 'ch').replace(/(^|[^s])ti/g, '$1chi').replace(/(^|[^s])tu/g, '$1tsu')
    .replace(/hu/g, 'fu').replace(/(?:zy|jy|dy)/g, 'j').replace(/zi|di/g, 'ji').replace(/du/g, 'zu').replace(/wo/g, 'o')
    .replace(/m(?=[bp])/g, 'n').replace(/cch/g, 'tch')
    .replace(/nn(?![aiueo])/g, 'n')
    .replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/ei|ee/g, 'e').replace(/aa/g, 'a').replace(/ii/g, 'i');
