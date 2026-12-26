/** What a leaf (a picture, a file, a note link, a formula) is as text, with its address. */
function leafText(n) {
  const { href, src, alt, name } = n.attrs;
  if (href) return `[${name || href}](${href})`;
  return n.type.spec.toText?.({ node: n }) ?? (src ? `![${alt || ''}](${src})` : '');
}

/** All the text of a node, one line per block: for places that can't keep its formatting. */
export const plainText = (node) => (node.isText ? node.text : node.isLeaf ? leafText(node) : node.textBetween(0, node.content.size, '\n', leafText));
