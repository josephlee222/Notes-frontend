/**
 * Remark plugin: "- [ ]" with nothing after it is a checklist item that is still empty, as the app writes it (a new
 * checklist starts with one). GitHub's rules only take it for one when there is text in it.
 */
export function remarkEmptyTasks() {
  return function walk(node, file) {
    for (const child of node.children || []) {
      if (child.type === 'listItem' && child.checked == null) {
        const [first] = child.children;
        const text = first?.type === 'paragraph' && first.children.length === 1 && first.children[0].type === 'text' && first.children[0].value;
        const at = first?.position?.start.offset ?? 0;
        if (/^\[[ xX]\]$/.test(text) && String(file).startsWith(text, at)) {
          child.checked = text !== '[ ]';
          first.children = [];
        }
      }
      if (child.type === 'list' || child.type === 'listItem' || child.type === 'blockquote') walk(child, file);
    }
  };
}
