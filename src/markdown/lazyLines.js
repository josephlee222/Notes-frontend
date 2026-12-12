// In Markdown a line typed right under a list item, without indenting, continues that item
// ("lazy continuation"). People mean it as a new line, and the card previews show it that way,
// so it becomes its own paragraph after the list. This works on the syntax tree, so source
// positions (used to tick checkboxes) stay correct.
const LIST_LINE = /^\s*([-*+]|\d+[.)])(\s|$)/;
export function remarkLazyLines() {
  return (tree, file) => {
    const src = String(file);
    const starts = [0];
    for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
    const lineText = (l) => src.slice(starts[l - 1], l < starts.length ? starts[l] - 1 : src.length);
    const out = [];
    for (const node of tree.children) {
      if (node.type !== 'list') {
        out.push(node);
        continue;
      }
      let emitted = 0;
      let cur = { ...node, children: [] };
      for (const item of node.children) {
        cur.children.push(item);
        emitted++;
        const para = item.children[item.children.length - 1];
        if (!para || para.type !== 'paragraph' || !para.position) continue;
        let lazy = null;
        for (let l = para.position.start.line + 1; l <= para.position.end.line; l++) {
          const t = lineText(l);
          if (t.trim() && !/^\s/.test(t) && !LIST_LINE.test(t)) {
            lazy = l;
            break;
          }
        }
        if (!lazy) continue;
        const keep = [];
        const move = [];
        for (const c of para.children) {
          if (!c.position || c.position.end.line < lazy) keep.push(c);
          else if (c.position.start.line >= lazy) move.push(c);
          else if (c.type === 'text') {
            let idx = -1;
            for (let i = 0; i < lazy - c.position.start.line; i++) idx = c.value.indexOf('\n', idx + 1);
            if (idx < 0) keep.push(c);
            else {
              keep.push({ ...c, value: c.value.slice(0, idx) });
              move.push({ ...c, value: c.value.slice(idx + 1) });
            }
          } else keep.push(c);
        }
        while (keep.length && keep[keep.length - 1].type === 'break') keep.pop();
        if (!move.length) continue;
        para.children = keep;
        out.push(cur);
        out.push({ type: 'paragraph', children: move, position: { start: { line: lazy, column: 1, offset: starts[lazy - 1] }, end: para.position.end } });
        cur = { ...node, children: [], ...(node.ordered ? { start: (node.start ?? 1) + emitted } : {}) };
      }
      if (cur.children.length) out.push(cur);
    }
    tree.children = out;
  };
}
