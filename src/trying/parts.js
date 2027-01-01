// Takes the text of a made-up note apart where a module draws a block (TryNote.jsx), and puts it together again with other text in one of them.

// (Not those in a list, which the app draws as well.)
const FENCE = /^(`{3,}(?![^\n]*`)|~{3,}(?!~))[ \t]*(\S*)[^\n]*\n([\s\S]*?)^\1[`~]*[ \t]*$/gm;
/** What is in a note: its text, and where the module draws a block { renderer, code, withIt(code) }, which gives the text of the note with another code in it. */
export function partsOf(text, renderers) {
  const content = text.replace(/\r\n?/g, '\n');
  const parts = [];
  let at = 0;
  for (const { 0: all, 1: fence, 2: word, 3: lines, index } of content.matchAll(FENCE)) {
    const language = word.toLowerCase();
    if (!renderers[language]) continue;
    const end = index + all.length;
    const withIt = (code) => {
      // (A longer fence around one that is in it, as the app makes it.)
      const sign = fence[0].repeat(Math.max(fence.length, ...Array.from(code.matchAll(/`{3,}|~{3,}/g), ([run]) => run.length + 1)));
      return `${content.slice(0, index)}${sign}${all.slice(fence.length, all.indexOf('\n'))}\n${code && `${code}\n`}${sign}${content.slice(end)}`;
    };
    parts.push({ text: content.slice(at, index) }, { renderer: renderers[language], code: lines.replace(/\n$/, ''), withIt });
    at = end;
  }
  return [...parts, { text: content.slice(at) }];
}
