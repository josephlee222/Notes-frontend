const textOf = (n) => (n.type === 'text' ? n.value : /^(ul|ol|pre|table)$/.test(n.tagName) ? '' : (n.children || []).map(textOf).join(''));
const isBox = (n) => n.tagName === 'input';

/** Rehype plugin: the tick boxes of a checklist are called what is written beside them (a screen reader says just
 *  "checkbox" otherwise), as in the editor. */
export function rehypeBoxNames() {
  const walk = (node) => {
    for (const n of node.children || []) {
      if (n.tagName === 'li') {
        const box = [n, ...n.children].flatMap((x) => x.children || []).find(isBox); // (in a paragraph where there are blank lines)
        const name = box && textOf(n).trim().replace(/\s+/g, ' ');
        if (name) box.properties.ariaLabel = name;
      }
      walk(n);
    }
  };
  return walk;
}
