// Remark plugin: due dates written in checklist items (📅 2026-12-31 or due:2026-12-31) become due: links,
// which the renderer shows as date chips.

const DUE = /(?:📅\s*|\bdue:\s*)(\d{4}-\d{2}-\d{2})\b/g;

// Turns due dates in text into due: links (rendered as DueChip), leaving code and links alone.
export function remarkDue() {
  const walk = (node) => {
    if (!node.children) return;
    const out = [];
    for (const c of node.children) {
      if (c.type === 'text' && DUE.test(c.value)) {
        DUE.lastIndex = 0;
        let last = 0;
        let m;
        while ((m = DUE.exec(c.value))) {
          if (m.index > last) out.push({ type: 'text', value: c.value.slice(last, m.index) });
          out.push({ type: 'link', url: `due:${m[1]}`, children: [{ type: 'text', value: m[0] }] });
          last = m.index + m[0].length;
        }
        if (last < c.value.length) out.push({ type: 'text', value: c.value.slice(last) });
        DUE.lastIndex = 0;
      } else {
        if (c.type !== 'link' && c.type !== 'code' && c.type !== 'inlineCode') walk(c);
        out.push(c);
      }
    }
    node.children = out;
  };
  return (tree) => walk(tree);
}
