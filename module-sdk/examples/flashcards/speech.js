// Reading cards aloud with the voices of the device (the browser's Web Speech). There may be none, or none for a
// language: canSay() tells, and onVoices() when that changes, as browsers find their voices only after a while (it returns
// a function that stops it).
import { onlyReadings } from './kana.js';
import { plainText } from './answers.js';

const synth = globalThis.speechSynthesis;
synth?.getVoices?.(); // (Chrome looks for them once it is asked)
const base = (lang) => lang.toLowerCase().split(/[-_]/)[0];

// Languages with letters of their own: by these a card's language is known, and which part of its text is in it.
const LETTERS = {
  ja: /[\u3040-\u30ff\u3400-\u9fff々]/,
  zh: /[\u3400-\u9fff]/,
  ko: /[\uac00-\ud7af]/,
  ru: /[\u0400-\u04ff]/,
  uk: /[\u0400-\u04ff]/,
  bg: /[\u0400-\u04ff]/,
  sr: /[\u0400-\u04ff]/,
  el: /[\u0370-\u03ff]/,
  he: /[\u0590-\u05ff]/,
  ar: /[\u0600-\u06ff]/,
  fa: /[\u0600-\u06ff]/,
  ur: /[\u0600-\u06ff]/,
  hi: /[\u0900-\u097f]/,
  bn: /[\u0980-\u09ff]/,
  ta: /[\u0b80-\u0bff]/,
  th: /[\u0e00-\u0e7f]/,
};

/** The language a text is in when its letters say so, or null. `script`: what the whole deck looks like (cards.js
 *  scriptOf), `app`: the app's language, for Chinese characters that several languages share. */
export function languageOf(text, script, app = 'en') {
  const plain = plainText(text);
  if (LETTERS.ko.test(plain)) return 'ko';
  if (LETTERS.ja.test(plain)) return /[\u3040-\u30ff]/.test(plain) || script === 'ja' || app === 'ja' ? 'ja' : app === 'zh-Hant' ? 'zh-TW' : 'zh-CN';
  return ['ru', 'el', 'he', 'ar', 'hi', 'bn', 'ta', 'th'].find((l) => LETTERS[l].test(plain)) || null;
}

/** What to say of a text in a language: of "がっこう · school" in Japanese only the first part. Null for nothing. */
export function sayable(text, lang) {
  // (Short and without long runs of spaces: some of what follows looks at a text again and again.)
  const short = text.slice(0, 5000).replace(/[^\S\n]+/g, ' ');
  const plain = plainText(base(lang) === 'ja' ? onlyReadings(short).replace(/・/g, '、') : short).trim();
  const letters = LETTERS[base(lang)];
  if (!letters) return /[\p{L}\p{N}]/u.test(plain) ? (plain.replace(/ ?\([^()]*\)/g, '').trim() || plain).slice(0, 1000) : null;
  const parts = plain.replace(/\([^()]*\)|（[^（）]*）/g, '').split(/[·•;；/／\n]|\s[-–—]\s/).filter((p) => letters.test(p));
  return parts.map((p) => p.replace(/[a-z]+/gi, ' ').replace(/[\s,，、]+$/, '').trim()).join('、').slice(0, 1000) || null;
}

const voices = () => synth?.getVoices?.() || [];
function voiceFor(lang) {
  const own = voices().filter((v) => base(v.lang) === base(lang));
  const same = own.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  const from = same.length ? same : own;
  return from.find((v) => v.default) || from.find((v) => v.localService) || from[0] || null;
}
export const canSay = (lang) => !!lang && !!voiceFor(lang);
/** The languages there are voices for: ['de', 'en', ...]. */
export const spoken = () => [...new Set(voices().map((v) => base(v.lang)))].sort();
export function onVoices(fn) {
  synth?.addEventListener?.('voiceschanged', fn);
  return () => synth?.removeEventListener?.('voiceschanged', fn);
}

let soon = 0;
let cut = -1e9; // when something was last cut short
/** Say a text, instead of what is being said. */
export function say(text, lang, { slow = false, onEnd = () => {} } = {}) {
  const words = synth && sayable(text, lang);
  if (!words) return false;
  const voice = voiceFor(lang);
  const u = new SpeechSynthesisUtterance(words);
  u.lang = voice?.lang.replace('_', '-') || lang;
  if (voice) u.voice = voice;
  u.rate = slow ? 0.6 : 0.95;
  u.onend = u.onerror = onEnd;
  clearTimeout(soon);
  // (Some browsers drop what comes right after cancel(); without anything to cancel it has to be at once, as iPhones
  // only start to speak on a tap.)
  if (synth.speaking || synth.pending || performance.now() - cut < 60) {
    synth.cancel();
    soon = setTimeout(() => synth.speak(u), 60);
  } else synth.speak(u);
  return true;
}
export function hush() {
  clearTimeout(soon);
  if (!synth?.speaking && !synth?.pending) return;
  synth.cancel();
  cut = performance.now();
}
let woken = false;
/** Call in a tap or key press that leads to reading aloud later on: iPhones only speak by themselves after that. */
export function wake() {
  if (woken || !synth) return;
  woken = true;
  const nothing = new SpeechSynthesisUtterance(' ');
  nothing.volume = 0;
  synth.speak(nothing);
}
