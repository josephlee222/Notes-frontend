import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { Extension } from '@tiptap/core';
import { DOMParser, Fragment } from '@tiptap/pm/model';
import { TableMap } from '@tiptap/pm/tables';
import { readBrTags } from '../../markdown/brTags';
import { plainText } from '../markdown/plainText';

// GFM tables. A Markdown table row is one line of text, so a cell holds lines of text (paragraphs, written
// with <br> between them) and nothing else: a list, a heading or another table in a cell has no Markdown.
// The schema keeps those out, and cellLines() turns them into lines wherever they could come in. There
// are no merged cells either, and the first row is the header. Column alignment is kept on the cells.

/** Any content as the lines of text a cell can hold: every block of text in it, in order, as a paragraph. */
export function cellLines(content, schema) {
  const { paragraph } = schema.nodes;
  const out = [];
  const add = (text) => text.split('\n').forEach((l) => out.push(paragraph.create(null, l ? schema.text(l) : null)));
  const walk = (parent) =>
    parent.forEach((n) => {
      if (n.type === paragraph) out.push(n);
      else if (n.type.spec.code) add(n.textContent);
      else if (n.isTextblock) out.push(paragraph.create(null, n.content));
      else if (!n.isLeaf) walk(n);
      else if (plainText(n)) add(plainText(n));
    });
  walk(content);
  return out;
}

// A pasted cell (<td>, <th>): whatever is in it, as lines. Without this the parser would end the table at
// a list or a heading and start another one after it.
function pastedCell(dom, schema) {
  // Text copied in the editor itself has its spaces as they are.
  const doc = DOMParser.fromSchema(schema).parse(dom, { preserveWhitespace: !!dom.closest('[data-pm-slice]') });
  const lines = cellLines(doc, schema);
  return Fragment.from(lines.length ? lines : schema.nodes.paragraph.create());
}
const linesOnly = (cell, tag) =>
  cell.extend({
    content: 'paragraph+',
    parseHTML: () => [{ tag, getContent: pastedCell }],
    // No column widths in Markdown (and looking for a pasted cell's reads through its whole table, for every cell).
    addAttributes() {
      return { ...this.parent(), colwidth: { default: null } };
    },
  });

const CellAlign = Extension.create({
  name: 'cellAlign',
  addGlobalAttributes: () => [
    {
      types: ['tableHeader', 'tableCell'],
      attributes: {
        align: {
          default: null,
          parseHTML: (el) => el.style.textAlign || null,
          renderHTML: (a) => (a.align ? { style: `text-align: ${a.align}` } : {}),
        },
      },
    },
  ],
});

// A cell's inline content, one paragraph per line.
function paragraphs(inline) {
  const lines = [[]];
  for (const n of inline) {
    if (n.type === 'hardBreak') lines.push([]);
    else lines[lines.length - 1].push(n);
  }
  return lines.map((content) => ({ type: 'paragraph', content }));
}

export default {
  name: 'tables',
  extensions: [Table.configure({ resizable: false }), TableRow, linesOnly(TableHeader, 'th'), linesOnly(TableCell, 'td'), CellAlign],
  block: {
    // Every row gets the header's number of cells, as GFM shows it: extra cells are dropped, missing ones empty.
    table: (node, ctx) => {
      const width = node.children[0]?.children.length || 1;
      return {
        type: 'table',
        content: node.children.map((row, r) => ({
          type: 'tableRow',
          content: Array.from({ length: width }, (_, c) => ({
            type: r === 0 ? 'tableHeader' : 'tableCell',
            attrs: { align: node.align?.[c] || null },
            content: paragraphs(row.children[c] ? ctx.inline(readBrTags(row.children[c].children)) : []),
          })),
        })),
      };
    },
  },
  toMdast: {
    table(node, ctx) {
      // The grid as it shows: a merged cell (from a pasted table) writes its text once and empty cells for the
      // rest of its room, so no row ends up longer than the header, which would drop its last cells.
      const { map, width, height } = TableMap.get(node);
      const written = new Set();
      const cell = (r, c) => {
        const pos = map[r * width + c];
        if (!pos || written.has(pos)) return [];
        written.add(pos);
        return cellLines(node.nodeAt(pos), node.type.schema).flatMap((p, i) => [...(i ? [{ type: 'break' }] : []), ...ctx.inline(p)]);
      };
      const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
      return {
        type: 'table',
        align: times(width, (c) => (map[c] && node.nodeAt(map[c]).attrs.align) || null),
        children: times(height, (r) => ({ type: 'tableRow', children: times(width, (c) => ({ type: 'tableCell', children: cell(r, c) })) })),
      };
    },
  },
};
