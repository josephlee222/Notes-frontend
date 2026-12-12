import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { Extension } from '@tiptap/core';

// GFM tables. Markdown tables hold one line of text per cell and no merged cells, and their first row
// is the header. Column alignment is kept on the cells.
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

export default {
  name: 'tables',
  extensions: [Table.configure({ resizable: false }), TableRow, TableHeader, TableCell, CellAlign],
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
            content: [{ type: 'paragraph', content: row.children[c] ? ctx.inline(row.children[c].children) : [] }],
          })),
        })),
      };
    },
  },
  toMdast: {
    table(node, ctx) {
      const rows = node.content.content;
      return {
        type: 'table',
        align: (rows[0]?.content.content || []).map((c) => c.attrs.align || null),
        children: rows.map((row) => ({
          type: 'tableRow',
          children: row.content.content.map((cell) => ({
            type: 'tableCell',
            // A cell holds one line: its paragraphs are joined with spaces.
            children: cell.content.content.flatMap((p, i) => [...(i ? [{ type: 'text', value: ' ' }] : []), ...ctx.inline(p)]),
          })),
        })),
      };
    },
  },
};
