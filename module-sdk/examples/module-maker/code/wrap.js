// Long lines go on below on a phone, a little further in than they begin: so one still sees what belongs to what.
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';

const MORE = 2; // letters further in than the line itself
const MOST = 16; // (there isn't much room)
const marks = new Map(); // indent -> how such a line looks
function markFor(indent) {
  if (!marks.has(indent)) marks.set(indent, Decoration.line({ attributes: { style: `text-indent: -${indent}ch; padding-left: calc(${indent}ch + 6px)` } }));
  return marks.get(indent);
}
function linesOf(view) {
  const all = [];
  for (const { from, to } of view.visibleRanges) {
    for (let at = from; at <= to; ) {
      const line = view.state.doc.lineAt(at);
      if (line.length > 20) all.push(markFor(Math.min(/^ */.exec(line.text)[0].length + MORE, MOST)).range(line.from));
      at = line.to + 1;
    }
  }
  return Decoration.set(all);
}
const indents = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.decorations = linesOf(view);
    }
    update(update) {
      if (update.docChanged || update.viewportChanged) this.decorations = linesOf(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
export const wrapping = [EditorView.lineWrapping, indents];
