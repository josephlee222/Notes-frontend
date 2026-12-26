// Line breaks inside table cells. A Markdown table row is one line, so a cell with several lines writes
// them with <br>, the way other Markdown apps do. Raw HTML is otherwise never read in notes; this one
// tag becomes an ordinary line break in the syntax tree, before anything drops or shows it as HTML.
const BR = /^<br\s*\/?>$/i;

/** The same nodes with every <br> among them (also inside bold, links...) turned into a line break. */
export const readBrTags = (nodes) =>
  nodes.map((n) => {
    if (n.type === 'html' && BR.test(n.value.trim())) return { type: 'break', position: n.position };
    return n.children ? { ...n, children: readBrTags(n.children) } : n;
  });

/** Remark plugin for the reading view. */
export function remarkBrTags() {
  return (tree) => {
    tree.children = readBrTags(tree.children);
  };
}
