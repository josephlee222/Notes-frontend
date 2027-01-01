// Colours for short pieces of code: what each bit of it is. Not a real reader of JavaScript, but right for what stands in the guide.
//   piecesOf("await notes.get(id)") -> [{ text: 'await', kind: 'word' }, { text: ' notes.' }, { text: 'get', kind: 'call' }, …]
// kind: 'word' (of the language), 'call' (what is called), 'text', 'number', 'note' (a comment), 'key' (in JSON), or nothing

const WORDS = 'as async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while with yield';
const IS_WORD = new Set(WORDS.split(' '));
const PIECE = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")|(`)|((?<![\p{L}\p{N}_$.])\d[\d_]*(?:\.\d+)?)|([\p{L}_$][\p{L}\p{N}_$]*)/gu;
const TAG = /(<!--[\s\S]*?-->|#[^\n]*)|("[^"\n]*")/g;

/** The end of a template that begins at `from` (after its `): { to, holes: [[from, to], …] }. */
function template(code, from) {
  const holes = [];
  for (let i = from; i < code.length; i++) {
    if (code[i] === '\\') i++;
    else if (code[i] === '`') return { to: i + 1, holes };
    else if (code[i] === '$' && code[i + 1] === '{') {
      const start = i + 2;
      let deep = 1;
      for (i = start; i < code.length && deep; i++) {
        if (code[i] === '{') deep++;
        else if (code[i] === '}') deep--;
        else if (code[i] === '`') i = template(code, i + 1).to - 1;
      }
      if (!deep) i--;
      holes.push([start, i]);
    }
  }
  return { to: code.length, holes };
}

/** kind: 'js', 'json', 'text' (a file of another sort: only its comments and texts) or 'css'. */
export function piecesOf(code, kind = 'js') {
  const pieces = [];
  const put = (text, as) => {
    if (!text) return;
    const last = pieces.at(-1);
    if (last && last.kind === as) last.text += text;
    else pieces.push(as ? { text, kind: as } : { text });
  };
  const plainly = (pattern, kindOf) => {
    let at = 0;
    for (const m of code.matchAll(pattern)) {
      put(code.slice(at, m.index));
      put(m[0], kindOf(m));
      at = m.index + m[0].length;
    }
    put(code.slice(at));
    return pieces;
  };
  if (kind === 'text') return plainly(TAG, ([, note]) => (note ? 'note' : undefined));
  if (kind === 'css') return plainly(/(\/\*[\s\S]*?\*\/)|(--[\w-]+)|(\b\d[\d.]*(?:px|ms|s|%|rem|em)?\b)/g, ([, note, name]) => (note ? 'note' : name ? 'call' : 'number'));

  let at = 0;
  PIECE.lastIndex = 0;
  for (let m = PIECE.exec(code); m; m = PIECE.exec(code)) {
    put(code.slice(at, m.index));
    const [all, note, text, tick, number, name] = m;
    at = m.index + all.length;
    if (note) put(note, 'note');
    else if (text) put(text, kind === 'json' && /^\s*:/.test(code.slice(at)) ? 'key' : 'text');
    else if (number) put(number, 'number');
    else if (tick) {
      const { to, holes } = template(code, at);
      let from = m.index;
      for (const [start, end] of holes) {
        put(code.slice(from, start), 'text');
        for (const piece of piecesOf(code.slice(start, end))) put(piece.text, piece.kind);
        from = end;
      }
      put(code.slice(from, to), 'text');
      at = to;
    } else if (IS_WORD.has(name) && code[m.index - 1] !== '.' && !/^\s*:(?!:)/.test(code.slice(at))) put(name, 'word');
    else put(name, /^\s*\(/.test(code.slice(at)) ? 'call' : undefined);
    PIECE.lastIndex = at;
  }
  put(code.slice(at));
  return pieces;
}
