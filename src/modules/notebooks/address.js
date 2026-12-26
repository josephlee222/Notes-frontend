// The web address of a public notebook, worked out as the server does (app/social.py): a-z, 0-9 and dashes.
export const ADDRESS_MAX = 80;
const PLAIN = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ı: 'i' };
// Café is cafe, and ＡＢＣ from a Japanese keyboard is abc.
const latin = (text) =>
  text
    .toLowerCase()
    .replace(/[ßæœøłđı]/g, (c) => PLAIN[c])
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');
const trim = (address) => address.replace(/^-+|-+$/g, '');

/** What is typed as an address, as far as it can be one. (A dash at the end stays: more is to come.) */
export const typedAddress = (text) =>
  latin(text)
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+/, '');

/** The address a label gets when none is typed; taken: the ones this person has. 仕事 is notebook, or notebook-2. */
export function addressFor(label, taken = []) {
  const address = trim(trim(latin(label).replace(/[^a-z0-9]+/g, '-')).slice(0, ADDRESS_MAX)) || 'notebook';
  let free = address;
  for (let n = 2; taken.includes(free); n++) free = `${trim(address.slice(0, 70))}-${n}`;
  return free;
}
