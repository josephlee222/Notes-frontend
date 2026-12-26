// Japanese as people type it: readings above words, kana, and Latin letters for people without a Japanese keyboard.

const READING = /\[([\u3040-\u30ff・]+)\]/g;
// (The rarer characters, from U+20000 on, are two letters long to JavaScript.)
const HAN = /[\u3005-\u3007\u303b\u3400-\u9fff\uf900-\ufaff\ud840-\ud8bf]/;
const isHan = (text, i) => HAN.test(text[i]) || (/[\udc00-\udfff]/.test(text[i]) && /[\ud840-\ud8bf]/.test(text[i - 1]));

/** Whether the kana in a word are in its reading, too, in their order. */
function isWhole(word, reading) {
  let at = 0;
  const read = hiragana(reading);
  return [...hiragana(word)].every((c) => HAN.test(c) || (at = read.indexOf(c, at) + 1) > 0);
}

/** A text in parts: words, and { word, reading }. 漢字[かんじ] is a word with its reading. That belongs to the characters
 *  before it that aren't kana, or to a whole word at the start or after a space: 食べ物[たべもの]. */
export function readings(text) {
  if (!text.includes('[')) return [text];
  const out = [];
  let at = 0;
  for (const m of text.matchAll(READING)) {
    // (Going back from the bracket, so each letter is looked at once however long the text is.)
    let from = m.index;
    while (from > at && isHan(text, from - 1)) from--;
    let start = from;
    while (start > at && !/[\s[\]]/.test(text[start - 1])) start--;
    if (start < from && (!start || /\s/.test(text[start - 1]))) {
      while (start < from && !isHan(text, start)) start++;
      if (isWhole(text.slice(start, m.index), m[1])) from = start;
    }
    if (from === m.index) continue; // (something else in brackets)
    if (from > at) out.push(text.slice(at, from));
    out.push({ word: text.slice(from, m.index), reading: m[1] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}
export const withoutReadings = (text) => readings(text).map((p) => p.word || p).join('');
export const onlyReadings = (text) => readings(text).map((p) => p.reading || p).join('');
/** Every way to say a text: 何[なに・なん] has two. */
export function pronunciations(text) {
  const parts = readings(text).map((p) => (p.reading ? p.reading.split('・').filter(Boolean) : [p]));
  const ways = Math.min(9, Math.max(1, ...parts.map((p) => p.length)));
  return Array.from({ length: ways }, (_, i) => parts.map((p) => p[i] ?? p[0] ?? '').join(''));
}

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
  let before = '';
  for (const c of hiragana(text)) {
    const last = before;
    before = c;
    if (c === 'っ') twice = true;
    else if (c === 'ー') out += out.at(-1) || '';
    else if (SMALL[c]) out = /(?:sh|ch|j)i$/.test(out) ? out.slice(0, -1) + SMALL[c][1] : out.replace(/i$/, '') + SMALL[c];
    else if (/[ぁぃぅぇぉ]/.test(c) && /[^aiueo]?[aiueo]$/.test(out)) out = out.slice(0, -1) + (last === 'う' ? 'w' : '') + LATIN[c]; // ファ, ティ, ウェ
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
