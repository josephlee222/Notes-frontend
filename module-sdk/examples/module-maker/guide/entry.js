// What is worked out from an entry to show it. Pure.
import { PLACES } from '../model/catalogue.js';
import { entryOf } from './data/index.js';

/** Whether its name is code: notes.get, and not "How a module works". */
export const isCode = (entry) => entry.kind !== 'topic' && !entry.title;
/** What an entry is called, in English: 'notes.get', 'part().show', or its title. */
export const nameOf = (entry) => entry.title || entry.code.replace(/^await /, '').replace(/^part\(name\)\.(\w+).*$/s, 'part().$1').replace(/^([\w.]+)\(.*\)$/s, '$1');
/** The first sentence: what it does, for lists. Works for a text in Japanese or Chinese, too. */
export const briefOf = (text) => /^[\s\S]*?(?:(?<!\be\.g)[.?!](?=\s|$)|[。？！])/.exec(text)?.[0] || text || '';
/** The same without the signs for links and code, where nothing of it can be pressed. */
export const unlinked = (text) => text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');

/** The names of the places it works in, when it isn't all of them. */
export const placesOf = (entry) => (entry.only || []).map((id) => PLACES.find((place) => place.id === id).name);

/** What can go wrong: { own: [{ code, text }] as the entry says it, common: codes that go for every call to the server }. */
export function errorsOf(entry) {
  const own = entry.errors || [];
  const common = [...(entry.permission ? ['consent_needed'] : []), ...(entry.server ? ['rate_limited', 'network', 'timeout'] : [])];
  return { own, common: common.filter((code) => !own.some((one) => one.code === code)) };
}

const LINK = /\[((?:`[^`]*`|[^\]`])+)\]\(([^)\s]+)\)|`([^`]+)`/g;
/** What `code` in a text leads to: `notes.get` and `toast()` are names of entries; a word alone, such as `title`, isn't taken for one. */
const leadsTo = (code) => {
  const name = code.replace(/\(\)$/, '').replace(/^part\(name\)/, 'part');
  return (code.includes('.') || code.endsWith('()') || /^[A-Z][A-Za-z]+Error$/.test(code)) && !/[\s/]/.test(code) && entryOf(name) ? name : undefined;
};
/** A text in pieces: [{ text, code?, to? }]. code: it is code; to: the entry or chapter it leads to. */
export function inlineOf(text) {
  const pieces = [];
  let at = 0;
  const put = (piece) => piece.text && pieces.push(piece);
  for (const m of String(text).matchAll(LINK)) {
    const [all, words, to, code] = m;
    put({ text: text.slice(at, m.index) });
    at = m.index + all.length;
    if (code) put({ text: code, code: true, ...(leadsTo(code) && { to: leadsTo(code) }) });
    else {
      const bare = /^`([^`]*)`$/.exec(words)?.[1];
      put({ text: bare ?? words.replaceAll('`', ''), ...(bare != null && { code: true }), to });
    }
  }
  put({ text: text.slice(at) });
  return pieces;
}
