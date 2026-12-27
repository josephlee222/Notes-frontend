import { Extension, markInputRule } from '@tiptap/core';

// **bold**, *italic* and ~~crossed out~~ typed right after Japanese, Chinese or Korean text, or an opening bracket or
// quote. The library's own rules want a space before the marks, which 明日の**会議** has none of; read back, it is bold.
// (Not for _ and __: Markdown wants a space or a sign before those.)
const BEFORE = '(?<=[\\p{sc=Han}\\p{sc=Hiragana}\\p{sc=Katakana}\\p{sc=Hangul}ー々\\u3000-\\u303f\\uff01-\\uff65([{"“‘—])';
const rule = (mark) => {
  const m = mark.replace(/\*/g, '\\*');
  return new RegExp(`${BEFORE}(${m}(?!\\s)([^${mark[0]}\\n]*[^${mark[0]}\\s])${m})$`, 'u');
};
const MARKS = { bold: rule('**'), italic: rule('*'), strike: rule('~~') };

export const TypedMarks = Extension.create({
  name: 'typedMarks',
  addInputRules() {
    const { marks } = this.editor.schema;
    return Object.entries(MARKS).map(([name, find]) => markInputRule({ find, type: marks[name] }));
  },
});
