// Web addresses in text: one rule for reading a note (remarkAddresses), for typing and pasting in the editor
// (editor/extensions/links.js) and for writing it (editor/markdown/serialize.js).
//
// GitHub's Markdown ends an address at a space, and Japanese and Chinese have none: 詳しくはhttps://example.com/a。次の文です。
// was one long link. So an address also ends at the first full-width sign, and at a Japanese or Chinese character right
// after a Latin letter or a digit. One after a / or another one belongs to it: ja.wikipedia.org/wiki/東京. (Not を, which
// no word starts with.)
const SIGN = '\u3000-\u3003\u3008-\u301b\uff01\uff08\uff09\uff0c\uff0e\uff1a\uff1b\uff1f\uff3b\uff3d\uff5b\uff5d\uff61-\uff64“”‘’…';
const CJK = '\\p{sc=Han}\\p{sc=Hiragana}\\p{sc=Katakana}';
const STOP = new RegExp(`[${SIGN}]|(?<=[A-Za-z\\d])[${CJK}]|(?<=/)を`, 'u');
const LAST_STOP = new RegExp(`(?:${STOP.source})$`, 'u');
/** The spaces and full-width signs at the end of a text. */
export const AFTER_ADDRESS = new RegExp(`[\\s${SIGN}]*$`);
const DONE = new RegExp(`^[?!.,:;*_~'")\\]]*(?=[\\s<>${SIGN}${CJK}]|$)`, 'u');

// Without the signs at its end, which belong to the sentence. A ) stays when its ( is in the address.
function trimmed(url) {
  let end = url.length;
  while (end && /[?!.,:;*_~'")\]]/.test(url[end - 1])) {
    const part = url.slice(0, end);
    if (part.endsWith(')') && part.split('(').length >= part.split(')').length) break;
    end--;
  }
  return url.slice(0, end);
}

/** Whether a link is opened from the app: web, mail and phone addresses, and places in the app. Never code (javascript:). */
export const canOpen = (href) => /^(?:https?:|mailto:|tel:|\/(?![/\\])|#)/i.test(href || '');

/** The part of an address (text without spaces) that is the address: all of it, or up to the Japanese or Chinese after it. */
export function addressIn(text) {
  const stop = text.search(STOP);
  return stop < 0 ? text : trimmed(text.slice(0, stop));
}

const FIND = /(?<![a-z])https?:\/\/(?=[\p{L}\p{N}\u{10000}-\u{10ffff}])[^\s<>]+|(?<![a-z\d.@/-])www\.(?=[\p{L}\p{N}])[^\s<>]+|(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?![\w-])/giu;

// Without http:// or www. only names with one of these endings are addresses. No ending that files have, too (.md, .py,
// .rs, .sh, .pl, .zip, .mov, .is, .ai): notes are full of README.md and main.rs.
const ENDINGS = 'com|org|net|edu|gov|io|dev|app|co|info|sg|jp|cn|tw|hk|kr|uk|de|fr|eu|ca|au|nz';
const FIND_BARE = new RegExp(`${FIND.source}|(?<![\\w.@/:-])(?:[a-z\\d](?:[a-z\\d-]*[a-z\\d])?\\.)+(?:${ENDINGS})(?!\\.?[\\w@-])(?:[/?#:][^\\s<>]*)?`, 'giu');

/**
 * The web and mail addresses in a text: [{ start, end, href, done }]. `done`: the place of the space or the sign that
 * shows it is all there (the length of the text when it ends with it). `bare`: also those that are only a name
 * (example.com), as people type them. A reader of Markdown doesn't take them for one.
 */
export function addressesIn(text, bare = false) {
  if (bare ? !/[.@]/.test(text) : !/https?:\/\/|www\.|@/i.test(text)) return [];
  const find = bare ? FIND_BARE : FIND;
  const out = [];
  find.lastIndex = 0;
  for (let m; (m = find.exec(text)); ) {
    const mail = /^(?!www\.)[\w.+-]+@/i.test(m[0]);
    const url = mail ? m[0] : trimmed(addressIn(m[0]));
    const end = m.index + url.length;
    const after = DONE.exec(text.slice(end));
    out.push({ start: m.index, end, done: after && end + after[0].length, href: mail ? `mailto:${url}` : /^https?:/i.test(url) ? url : `${/^www\./i.test(url) ? 'http' : 'https'}://${url}` });
    find.lastIndex = end;
  }
  return out;
}

// Reads an address that ends at Japanese or Chinese text; any other is left to GitHub's rules. Here, and not in the tree
// afterwards, so that the text behind it is read as Markdown too (**bold**, the next address).
const seen = new WeakMap(); // the text being read -> up to where no Japanese or Chinese text follows an address
const literal = (type, prefix, before) => ({
  name: 'addressInText',
  previous: before,
  tokenize(effects, ok, nok) {
    const tokenizer = this;
    const { events } = this;
    let text = '';
    let left = 0;
    return begin;

    function begin(code) {
      effects.enter('literalAutolink');
      effects.enter(type);
      return start(code);
    }
    function start(code) {
      if (code === null || code < 0) return nok(code);
      const now = text + String.fromCharCode(code);
      if (prefix.test(now)) {
        effects.consume(code);
        text = now;
        return start;
      }
      return /(?:\/\/|\.)$/.test(text) ? effects.check({ tokenize: look, partial: true }, take, nok)(code) : nok(code);
    }
    // How far it goes. (Hundreds of addresses without a space between them: the first look tells about all of them.)
    function look(find, found, none) {
      const from = text.length;
      if (tokenizer.now().offset < seen.get(tokenizer)) return none;
      find.enter('data');
      return next;
      function next(code) {
        if (code === null || code < 0 || code === 60 || code === 62 || /\s/.test(String.fromCharCode(code))) {
          seen.set(tokenizer, tokenizer.now().offset);
          return none(code);
        }
        text += String.fromCharCode(code);
        find.consume(code);
        if (!LAST_STOP.test(text.slice(-3))) return next;
        left = addressIn(text).length - from;
        find.exit('data');
        return left > 0 && /^[\p{L}\p{N}]/u.test(text.slice(from)) && !inBrackets(events) ? found : none;
      }
    }
    function take(code) {
      if (left--) {
        effects.consume(code);
        return take;
      }
      effects.exit(type);
      effects.exit('literalAutolink');
      return ok(code);
    }
  },
});
// In the text of a link an address is no link of its own.
const inBrackets = (events) => events.some(([, token]) => /^label(?:Link|Image)$/.test(token.type) && !token._balanced);
const letter = (code) => code !== null && /[a-z]/i.test(String.fromCharCode(code));
const http = literal('literalAutolinkHttp', /^h(?:t(?:t(?:p(?:s?(?::\/{0,2})?)?)?)?)?$/i, (code) => !letter(code));
const www = literal('literalAutolinkWww', /^w(?:w(?:w\.?)?)?$/i, (code) => code === null || code < 0 || /[\s(*_~[\]]/.test(String.fromCharCode(code)));

/** Remark plugin: the rule above, also for <https://...> as the editor wrote whole sentences until now. */
export function remarkAddresses() {
  const data = this.data();
  (data.micromarkExtensions ||= []).push({ text: { 72: http, 104: http, 87: www, 119: www } });
  return (tree, file) => {
    const src = String(file);
    if (/https?:|www\./i.test(src)) split(tree, src);
  };
}

const at = (point, n) => point && { ...point, column: point.column + n, offset: point.offset + n };

function split(parent, src) {
  parent.children = parent.children.flatMap((node) => cut(node, src)).reduce((out, node) => {
    // Text next to what was split off is one piece with it.
    const last = out.at(-1);
    if (node.type === 'text' && last?.type === 'text') out[out.length - 1] = { ...last, value: last.value + node.value, position: last.position && node.position && { start: last.position.start, end: node.position.end } };
    else out.push(node);
    return out;
  }, []);
}

// A link that is only an address, up to where the address ends, and what comes after it.
function cut(node, src) {
  const text = node.type === 'link' && node.children.length === 1 && node.children[0].type === 'text' && node.children[0].value;
  if (!text && node.children) split(node, src);
  const from = node.position?.start;
  const end = text && (node.url === text || node.url === `http://${text}`) && src[from?.offset] !== '[' ? addressIn(text).length : 0;
  if (!end || end === text.length) return [node];
  const start = src[from?.offset] === '<' ? at(from, 1) : from;
  const piece = (a, b) => ({ type: 'text', value: text.slice(a, b), position: start && { start: at(start, a), end: b === text.length ? node.position.end : at(start, b) } });
  const link = (a, b, url) => ({ type: 'link', title: null, url, children: [piece(a, b)], position: start && { start: a ? at(start, a) : from, end: at(start, b) } });
  const out = [link(0, end, node.url.slice(0, node.url.length - text.length + end))];
  let done = end;
  for (const a of addressesIn(text.slice(end))) {
    out.push(piece(done, a.start + end), link(a.start + end, a.end + end, a.href));
    done = a.end + end;
  }
  return [...out, piece(done, text.length)].filter((n) => n.value !== '');
}
