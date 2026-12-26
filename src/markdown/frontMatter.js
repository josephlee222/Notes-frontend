// Settings at the top of a note, as Obsidian and many websites write them: lines like "title: x" between two lines of
// three dashes. Markdown has no word for them and reads a rule with a giant heading under it. Every line must look like
// settings, so that text between two rules is never taken for them. A line may fit only one of the kinds: with two ways to
// read each, forty lines would take for ever.
const LINE = /(?:[^\s#:\]}-](?:[^\r\n:]|:(?![ \t\r\n]))*:(?=[ \t\r\n])[^\r\n]*|- [^\r\n]*|[ \t]+\S[^\r\n]*|#[^\r\n]*|[\]}][^\r\n]*)\r?\n/;
const FRONT = new RegExp(`^---[ \\t]*\\r?\\n(?=[^\\s#:-])(?:${LINE.source})+---[ \\t]*(?=\\r?\\n|$)`);

/** The front matter a note starts with, dashes included, or ''. */
export const frontMatter = (md) => (md.startsWith('---') ? (FRONT.exec(md)?.[0] ?? '') : '');

/**
 * Remark plugin: reads it as one block of its own ('yaml'). Pages leave that out; the editor shows it as raw text, which
 * it never rewrites. The rest is read with blanks in its place, so every position stays right.
 */
export function remarkFrontMatter() {
  const read = this.parser;
  this.parser = (md, file) => {
    const front = frontMatter(md);
    if (!front) return read(md, file);
    const tree = read(front.replace(/[^\r\n]/g, ' ') + md.slice(front.length), file);
    const lines = front.split('\n');
    const end = { line: lines.length, column: lines.at(-1).length + 1, offset: front.length };
    tree.children.unshift({ type: 'yaml', value: front, position: { start: { line: 1, column: 1, offset: 0 }, end } });
    return tree;
  };
}
