// A small reader for stylesheets, only to colour them: comments, texts, selectors, properties, numbers and colours.
import { LanguageSupport, StreamLanguage } from '@codemirror/language';

const css = StreamLanguage.define({
  name: 'css',
  startState: () => ({ inside: 0, value: false, comment: false }),
  token(stream, state) {
    if (state.comment) {
      state.comment = !stream.match(/^.*?\*\//);
      if (state.comment) stream.skipToEnd();
      return 'comment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('/*')) {
      state.comment = true;
      return 'comment';
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"?|^'(?:[^'\\]|\\.)*'?/)) return 'string';
    if (stream.match(/^@[\w-]+/)) return 'keyword';
    const c = stream.peek();
    if (c === '{' || c === '}') {
      stream.next();
      state.inside = Math.max(0, state.inside + (c === '{' ? 1 : -1));
      state.value = false;
      return 'bracket';
    }
    if (c === ';') {
      stream.next();
      state.value = false;
      return 'punctuation';
    }
    if (c === ':' && !state.value && state.inside && !/[{]/.test(stream.string.slice(stream.pos))) {
      stream.next();
      state.value = true;
      return 'punctuation';
    }
    if (state.value) {
      if (stream.match(/^#[\da-f]{3,8}\b/i)) return 'number';
      if (stream.match(/^-?(?:\d*\.)?\d+(?:%|[a-z]+)?/i)) return 'number';
      if (stream.match(/^--[\w-]+/)) return 'propertyName';
      if (stream.match(/^[\w-]+(?=\()/)) return 'variableName.function';
      if (stream.match(/^![a-z]+/i)) return 'keyword';
      if (stream.match(/^[\w-]+/)) return 'variableName';
    } else {
      if (stream.match(/^--[\w-]+/)) return 'propertyName';
      if (stream.match(/^[.#]?[\w-]+/)) return state.inside && !/[{]/.test(stream.string) && /:/.test(stream.string) ? 'propertyName' : 'tagName';
    }
    stream.next();
    return 'punctuation';
  },
  languageData: { commentTokens: { block: { open: '/*', close: '*/' } }, closeBrackets: { brackets: ['(', '[', '{', "'", '"'] }, indentOnInput: /^\s*\}$/ },
  indent: (state, after, context) => (state.inside - (/^\s*\}/.test(after) ? 1 : 0)) * context.unit,
});
export const cssLanguage = () => new LanguageSupport(css);
