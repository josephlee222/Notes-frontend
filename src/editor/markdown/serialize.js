import { toMarkdown } from 'mdast-util-to-markdown';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { mathToMarkdown } from 'mdast-util-math';
import { italicMark } from './italic';
import { plainText } from './plainText';

// Editor document -> Markdown, for blocks that were edited. Written in the notes' usual style: "-"
// bullets, **bold**, _italic_, ``` fences, "---" rules and plain newlines for line breaks.
export const STYLE = {
  bullet: '-',
  bulletOrdered: '.',
  strong: '*',
  fence: '`',
  fences: true,
  rule: '-',
  listItemIndent: 'one',
  incrementListMarker: true,
  tightDefinitions: true,
};

export function makeSerializer(features) {
  const nodeMap = {};
  const markMap = {};
  const handlers = {};
  for (const f of features) {
    for (const [k, fn] of Object.entries(f.toMdast || {})) nodeMap[k] ||= fn;
    for (const [k, fn] of Object.entries(f.markToMdast || {})) markMap[k] ||= fn;
    Object.assign(handlers, f.handlers || {});
  }
  const options = { ...STYLE, handlers, extensions: [gfmToMarkdown({ tablePipeAlign: false }), mathToMarkdown()] };

  const toMd = (node) => {
    const fn = nodeMap[node.type.name];
    if (fn) return fn(node, ctx);
    // No Markdown for this one: its text goes in, so what was typed is saved whatever it is in.
    const text = { type: 'text', value: plainText(node) };
    return node.isInline ? text : { type: 'paragraph', children: [text] };
  };

  // Inline content -> phrasing nodes, wrapping runs that share marks (in schema order) in one node.
  function inline(parent) {
    const root = { children: [] };
    let stack = []; // [{ mark, node }]
    parent.forEach((child) => {
      const marks = child.marks.filter((m) => m.type.name !== 'code');
      let keep = 0;
      while (keep < stack.length && keep < marks.length && stack[keep].mark.eq(marks[keep])) keep++;
      stack = stack.slice(0, keep);
      for (const m of marks.slice(keep)) {
        const fn = markMap[m.type.name];
        if (!fn) continue;
        const node = fn(m, []);
        (stack.length ? stack[stack.length - 1].node : root).children.push(node);
        stack.push({ mark: m, node });
      }
      const into = (stack.length ? stack[stack.length - 1].node : root).children;
      if (child.isText) {
        const code = child.marks.some((m) => m.type.name === 'code');
        const last = into[into.length - 1];
        if (code) into.push({ type: 'inlineCode', value: child.text });
        else if (last?.type === 'text') last.value += child.text;
        else into.push({ type: 'text', value: child.text });
      } else {
        const r = toMd(child);
        into.push(...(Array.isArray(r) ? r : [r]));
      }
    });
    return root.children;
  }

  const ctx = {
    inline,
    blocks: (parent) => parent.content.content.flatMap((c) => toMd(c)),
  };

  // One top-level block -> its Markdown, without the trailing newline.
  return function serializeBlock(node) {
    if (node.type.name === 'paragraph' && !node.content.size) return '';
    const md = toMarkdown({ type: 'root', children: [].concat(toMd(node)) }, { ...options, emphasis: italicMark(node.textContent) });
    return md.replace(/\n+$/, '');
  };
}
