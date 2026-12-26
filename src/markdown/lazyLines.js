// In Markdown a line typed right under a list item, without indenting, continues that item
// ("lazy continuation"). People mean it as a new line, and the card previews show it that way,
// so it becomes its own paragraph after the list. This works on the syntax tree, so source
// positions (used to tick checkboxes) stay correct.
const LINE_END = /\r\n?|\n/g;
const LIST_LINE = /^\s*([-*+]|\d+[.)])(\s|$)/;
export function remarkLazyLines() {
  return (tree, file) => {
    const src = String(file);
    // (Lines as the reader of Markdown counts them: a \r on its own ends one, too.)
    const ends = [...src.matchAll(LINE_END)];
    const startOf = (l) => (l > 1 ? ends[l - 2].index + ends[l - 2][0].length : 0);
    const lineText = (l) => src.slice(startOf(l), ends[l - 1]?.index);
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
            // (The reader takes the character after a box off its text. For a [ ] alone on its line that is the line end.)
            const boxed = item.checked != null && c === para.children[0] && /^(?:\n|\r(?!\n))/.test(src.slice(c.position.start.offset - 1));
            const at = lazy - c.position.start.line - (boxed ? 2 : 1);
            const end = [...c.value.matchAll(LINE_END)][at];
            if (at < 0) move.push(c);
            else if (!end) keep.push(c);
            else {
              keep.push({ ...c, value: c.value.slice(0, end.index) });
              move.push({ ...c, value: c.value.slice(end.index + end[0].length) });
            }
          } else keep.push(c);
        }
        while (keep.length && keep[keep.length - 1].type === 'break') keep.pop();
        if (!move.length) continue;
        para.children = keep;
        out.push(cur);
        out.push({ type: 'paragraph', children: move, position: { start: { line: lazy, column: 1, offset: startOf(lazy) }, end: para.position.end } });
        cur = { ...node, children: [], ...(node.ordered ? { start: (node.start ?? 1) + emitted } : {}) };
      }
      if (cur.children.length) out.push(cur);
    }
    tree.children = out;
  };
}
