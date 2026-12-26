/** Whether text has Chinese or Japanese in it: no spaces between words, and characters twice as wide as Latin letters. */
export const hasCjk = (text) => /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u.test(text);
