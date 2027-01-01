// JSON, read with a kind eye: with curly quotes, comments, commas too many or too few, quotes inside of a text, or cut off in the middle.

const QUOTES = { '"': '"”“', '“': '”“"', '”': '”"', '„': '“”"', "'": "'’", '‘': "’'", '「': '」', '『': '』' };
const AFTER = /[\s,:}\]，：]/;
/** What can follow the end of a text: the next thing of the JSON, and not only more words. */
const NEXT = /^(?:[:}\]：]|[,，]\s*(?:["“”„'‘「『{}[\]\-\d]|(?:true|false|null)\b|[\p{L}_$][\p{L}\p{N}_$-]*\s*[:：]\s*["“„'‘「『{[\-\dtf]|\/[/*]|$)|["“„'‘「『])/u;
const WORDS = { true: true, True: true, false: false, False: false, null: null, None: null };
const NOTHING = Symbol('nothing');
const DEEP = 100; // nobody means lists in lists in lists this far down

/**
 * { value, end, whole } from a "{" or "[" on. A text goes on until a quote that something of the JSON follows, so quotes inside one do no harm. What is cut off gives what was there
 * until then, and isn't whole.
 */
export function readLoosely(source, from = 0) {
  let at = from;
  let whole = true;
  let deep = 0;
  const isOver = () => {
    if (at < source.length) return false;
    whole = false;
    return true;
  };
  const space = () => {
    for (;;) {
      const gap = /^(?:[\s,，]+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)/.exec(source.slice(at, at + 2000));
      if (!gap) return;
      at += gap[0].length;
    }
  };
  function words() {
    const ends = QUOTES[source[at++]];
    let out = '';
    let open = false; // in the {…} of a sum, which may have texts of its own
    for (; at < source.length; at++) {
      const c = source[at];
      if (c === '{' || c === '}') open = c === '{';
      if (c === '\\' && at + 1 < source.length) {
        const next = source[++at];
        if (next === 'u' && /^[0-9a-f]{4}$/i.test(source.slice(at + 1, at + 5))) {
          out += String.fromCharCode(parseInt(source.slice(at + 1, at + 5), 16));
          at += 4;
        } else out += { n: '\n', t: '\t', r: '', b: '', f: '' }[next] ?? next;
      } else if (ends.includes(c) && (at + 1 >= source.length || AFTER.test(source[at + 1]))) {
        // (A comma inside a text comes after a quote, too: then no other quote follows.)
        const after = source.slice(at + 1, at + 200);
        const rest = after.trimStart();
        if ((!rest || NEXT.test(rest)) && !(open && /^[^\n{]*\}/.test(after))) {
          at++;
          return out;
        }
        out += c;
      } else out += c;
    }
    whole = false;
    return NOTHING;
  }
  function value() {
    if (source[at] === '{' || source[at] === '[') return inside(source[at] === '{' ? things : list);
    if (QUOTES[source[at]]) return words();
    const bare = /^[^,，}\]\n]*/.exec(source.slice(at))[0];
    at += bare.length;
    const word = bare.replace(/\/[/*].*$/, '').trim();
    isOver();
    if (!word) return NOTHING;
    return Object.hasOwn(WORDS, word) ? WORDS[word] : Number.isFinite(+word) ? +word : word;
  }
  function inside(read) {
    if (++deep > DEEP) at = source.length;
    const out = read();
    deep--;
    return out;
  }
  function list() {
    const out = [];
    at++;
    for (;;) {
      space();
      if (isOver() || source[at] === '}') return out;
      if (source[at] === ']') return at++, out;
      const before = at;
      const one = value();
      if (one !== NOTHING) out.push(one);
      if (at === before) at++;
    }
  }
  function things() {
    const out = {};
    at++;
    for (;;) {
      space();
      if (isOver()) return out;
      if (source[at] === '}') return at++, out;
      if (source[at] === ']') return out;
      let key;
      if (QUOTES[source[at]]) {
        key = words();
        if (key === NOTHING) return out;
      } else {
        const bare = /^[^\s:：,{}"]+/.exec(source.slice(at, at + 100));
        if (!bare) {
          at++;
          continue;
        }
        key = bare[0];
        at += key.length;
      }
      space();
      if (source[at] !== ':' && source[at] !== '：') continue;
      at++;
      space();
      if (isOver()) return out;
      const one = value();
      if (one !== NOTHING && key !== '__proto__') out[key] = one;
    }
  }
  return { value: inside(source[at] === '[' ? list : things), end: at, whole };
}

/** What a whole file says: { value, whole }. */
export function jsonOf(text) {
  try {
    return { value: JSON.parse(text) ?? {}, whole: true };
  } catch {
    const at = text.search(/[{[]/);
    return at < 0 ? { value: {}, whole: false } : readLoosely(text, at);
  }
}
