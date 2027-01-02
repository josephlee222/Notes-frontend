// A colour of one's own: what the two sliders say, and what is typed in.
import { ACCENTS, fromLch, toLch } from '../../palette';

/** How light a hue is where it looks most like itself: yellow is a light colour, blue a dark one. */
const lightOf = (hue) => 0.56 + 0.26 * Math.exp(-((((hue - 95 + 540) % 360) - 180) ** 2) / 1800);
/** The most colour that a screen can show at that lightness. */
const most = (light, hue) => toLch(fromLch(light, 0.4, hue))[1];
const between = (low, v, high) => Math.min(high, Math.max(low, v));

/**
 * '#11858a' -> what the sliders have: { hue: 0-360, saturation: 0-1 of what is possible, lift }. lift: how much lighter than
 * its hue usually is. It has no slider, but keeps every colour what it is: colourOf() gives the same one back.
 */
export function slidersOf(hex) {
  const [light, chroma, hue] = toLch(hex);
  // (A grey, black or white has a trace of some hue, which would be all that there can be of it at the lightness of white.)
  const saturation = chroma < 0.0005 ? 0 : chroma / most(light, hue);
  return { hue, saturation, lift: light - lightOf(hue) };
}

export function colourOf({ hue, saturation, lift }) {
  const light = lightOf(hue) + lift;
  return fromLch(light, saturation * most(light, hue), hue);
}

/** The sliders after one of them was moved: change is { hue } or { saturation }. */
export function moved(sliders, change) {
  // (Of a black or white nobody would see that anything moves.)
  const next = { ...sliders, lift: between(-0.12, sliders.lift, 0.12), ...change };
  // A grey has no hue to see, so it gets some colour with one.
  if (change.hue !== undefined && sliders.saturation < 0.05) next.saturation = 0.6;
  return next;
}

// For CSS gradients. (The hues are all as light as each other there, and lighter than what most of them make: on a wheel as small
// as a fingertip dark ones look like mud.)
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
export const HUES = steps(24).map((at) => fromLch(0.72, 0.17, at * 360)).join(', ');
// (What moving it there makes, or the track of a white would be white all over.)
export const saturations = (sliders) => steps(6).map((saturation) => colourOf(moved(sliders, { saturation }))).join(', ');

const long = (code) => `#${(code.length === 3 ? code.replace(/./g, '$&$&') : code.slice(0, 6)).toLowerCase()}`;
// (Full-width characters are what a Japanese keyboard types.)
const plain = (text) => text.normalize('NFKC').trim();

/** What was typed as a hex code: '#18c', '18C', '1188cc' -> '#1188cc'. null when it is none. */
export function readHex(text) {
  const code = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(plain(text));
  return code && long(code[1]);
}
/** Whether it can still become one, if somebody types on. */
export const unfinished = (text) => /^#?[0-9a-f]{0,5}$/i.test(plain(text));

/** The first hex code in text that was pasted, such as 'color: #1188CC;'. (Without a # also, if it can't be a word or a number.) */
export function findHex(text) {
  const all = plain(text);
  const code = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])/i.exec(all) || /(?<![0-9a-z])([0-9a-f]{6})(?![0-9a-z])/i.exec(all);
  return readHex(all) || (code && long(code[1]));
}

const NAMED = Object.keys(ACCENTS).filter((id) => id !== 'grey').map((id) => [id, toLch(ACCENTS[id])[2]]);
const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
/** The accent colour that is closest to a hue, for somebody who doesn't see it. */
export const hueName = (hue) => NAMED.reduce((best, next) => (apart(next[1], hue) < apart(best[1], hue) ? next : best))[0];
