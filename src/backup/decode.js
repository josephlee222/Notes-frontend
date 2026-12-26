// Text of files that don't say how they were written. Old programs on Japanese and Chinese computers use an encoding
// of their own, and one can't be told from another by looking at it: the languages of the app and the browser decide.
import { locale } from '../i18n';

const LEGACY = [
  [/^ja/i, 'shift_jis'],
  [/^zh-(hant|tw|hk|mo)/i, 'big5'],
  [/^zh/i, 'gb18030'],
  [/^ko/i, 'euc-kr'],
];
const legacy = () => [locale(), ...(navigator.languages || [])].map((lang) => LEGACY.find(([re]) => re.test(lang))?.[1]).filter(Boolean);

function marked(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  return 'utf-8';
}

const latin = (bytes) => new TextDecoder('windows-1252').decode(bytes);
// The letters from 128 on in DOS (code page 850), in which Windows still writes names in zip files.
const DOS = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\xad±‗¾¶§÷¸°¨·¹³²■\xa0';
const dos = (bytes) => Array.from(bytes, (c) => (c < 128 ? String.fromCharCode(c) : DOS[c - 128])).join('');

/** The text in bytes: UTF-8 or UTF-16 when it can be that, otherwise what is usual where this person is. */
export function decodeText(bytes, western = latin) {
  for (const encoding of [marked(bytes), ...legacy()]) {
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(bytes);
    } catch {
      /* not this one */
    }
  }
  return western(bytes);
}
/** The same for names in a zip file. */
export const decodeNames = (bytes) => decodeText(bytes, dos);
