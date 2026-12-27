import { Selection, TextSelection } from '@tiptap/pm/state';
import { Slice, Fragment } from '@tiptap/pm/model';
import { closeHistory } from '@tiptap/pm/history';
import { findTable, isInTable } from '@tiptap/pm/tables';
import { cellLines } from './extensions/tables';

// Changing tables from outside the text: the table dialog, inserting and pasting. The functions take the editor
// state and return the transaction to dispatch; saving and deleting a table are undo steps of their own.

export { isInTable };

/** The table the caret is in: { node, pos, row, col } (row and col of its cell), or null. */
export function tableAt({ selection: { $from } }) {
  const t = findTable($from);
  return t && { node: t.node, pos: t.pos, row: $from.index(t.depth), col: $from.index(t.depth + 1) };
}

/**
 * Puts a table in: over the one the caret is in, else at the caret. The caret goes to the cell it was in, the
 * first one for a new table. Null when it is the same table.
 */
export function putTable(state, table) {
  const was = tableAt(state);
  if (was?.node.eq(table)) return null;
  const tr = closeHistory(state.tr);
  let pos = was?.pos;
  if (was) tr.replaceWith(pos, pos + was.node.nodeSize, table);
  else {
    tr.replaceSelectionWith(table, false);
    // At the end of the note, an empty line to go on from: without one a table is hard to get out of, above all on a phone.
    if (tr.doc.lastChild.type === table.type) tr.insert(tr.doc.content.size, state.schema.nodes.paragraph.create());
    const from = tr.mapping.map(state.selection.from, -1);
    tr.doc.nodesBetween(Math.max(0, from - 1), tr.doc.content.size, (n, p) => {
      if (pos == null && n.eq(table)) pos = p;
      return pos == null;
    });
  }
  if (!table.childCount) return tr.scrollIntoView(); // not one the editor can show: kept as its Markdown
  const row = table.child(Math.min(was?.row ?? 0, table.childCount - 1));
  const col = Math.min(was?.col ?? 0, row.childCount - 1);
  let end = pos + 2; // inside the table, inside its first row
  table.forEach((r, at) => r === row && (end += at));
  row.forEach((cell, at, i) => i === col && (end += at + cell.nodeSize - 2)); // the end of the text in the cell
  return tr.setSelection(TextSelection.create(tr.doc, end)).scrollIntoView();
}

/** Takes out the table the caret is in. */
export function removeTable(state) {
  const t = tableAt(state);
  if (!t) return null;
  const $at = state.doc.resolve(t.pos);
  const alone = !$at.parent.canReplace($at.index(), $at.index() + 1);
  const tr = closeHistory(state.tr).replaceWith(t.pos, t.pos + t.node.nodeSize, alone ? state.schema.nodes.paragraph.create() : []);
  return tr.setSelection(Selection.near(tr.doc.resolve(t.pos), alone ? 1 : -1)).scrollIntoView();
}

/** Blocks put in while the caret is in a cell: text, pictures and files go in the cell, anything else after the table. */
export function insertAtTable(state, blocks) {
  const { selection, schema, tr } = state;
  let from;
  if (blocks.every((n) => n.type === schema.nodes.paragraph)) {
    const { $from } = Selection.near(selection.$from);
    from = $from.parent.content.size ? $from.after() : $from.before(); // an empty line makes way for them
    tr.replaceWith(from, $from.after(), blocks);
  } else {
    const t = tableAt(state);
    from = t.pos + t.node.nodeSize;
    tr.insert(from, blocks);
  }
  const end = from + blocks.reduce((size, n) => size + n.nodeSize, 0);
  return tr.setSelection(Selection.near(tr.doc.resolve(end), -1));
}

/**
 * A pasted slice as it can go in a cell: its text, line by line. Text on one line and (parts of) a table stay as
 * they are: table editing spreads those over the cells.
 */
export function sliceForCell(slice, schema) {
  const parts = slice.content.content;
  const fits = (n) => n.isInline || n.type === schema.nodes.paragraph || /row|cell/.test(n.type.spec.tableRole);
  if (parts.every(fits) || (parts.length === 1 && parts[0].type.spec.tableRole)) return slice;
  const lines = cellLines(slice.content, schema);
  return lines.length ? new Slice(Fragment.from(lines), 1, 1) : Slice.empty;
}

/** Cells about to go into a table from its row `row` on: only the first row of a table is its header. */
export function headerCells(slice, row) {
  const { schema } = slice.content.firstChild?.type || {};
  const fix = (fragment, from) =>
    Fragment.from(
      fragment.content.map((n, i) => {
        const role = n.type.spec.tableRole;
        if (role === 'table') return n.copy(fix(n.content, from));
        if (role === 'row') return n.copy(Fragment.from(n.content.content.map((c) => cell(c, from + i))));
        return /cell/.test(role) ? cell(n, from) : n;
      }),
    );
  const cell = (c, at) => {
    const type = at ? schema.nodes.tableCell : schema.nodes.tableHeader;
    return c.type === type ? c : type.create(c.attrs, c.content);
  };
  return new Slice(fix(slice.content, row), slice.openStart, slice.openEnd);
}
