import { Extension } from '@tiptap/core';
import { NodeSelection, Plugin, PluginKey, Selection, TextSelection } from '@tiptap/pm/state';
import { helperLines } from '../markdown/bridge';
import { isCardLine, isMediaLine } from './cardLines';

// The caret and the keys around closed blocks: file cards, voice notes and pictures on a line of their own, tables,
// rules, maths, raw Markdown, and code that shows as a drawing (a diagram, a module's block).
//
// - Backspace below one, or Delete above one, first selects it; the next press deletes it. Text next to it stays put.
// - The caret is never left inside a card's line or the folded source of a drawing, where it can't be seen and typing
//   would change text nobody sees. It goes to the next line instead. Only what opens the source may put it there: see
//   goInside().
// - A tap below the last block, the arrow keys past it and Ctrl+End open a line after it.

// `view` tells whether a code block shows as its drawing right now (views/code.jsx marks it with data-folded).
const isFolded = (node, pos, view) => !!node.type.spec.code && !!view?.nodeDOM(pos)?.querySelector?.('[data-folded="1"]');
// No place for the caret in it.
const isShut = (node, pos, view) => isCardLine(node) || isFolded(node, pos, view);
// A closed block.
const isWhole = (node, pos, view) => isMediaLine(node) || node.isAtom || node.type.name === 'table' || isFolded(node, pos, view);
const isText = (node, pos, view) => !!node?.isTextblock && !isWhole(node, pos, view);

const caretAt = (tr, pos) => tr.setSelection(TextSelection.create(tr.doc, pos));

// An empty line at `pos` (between top-level blocks) with the caret in it. It writes no Markdown until typed into.
function newLine(tr, pos) {
  const line = tr.doc.type.schema.nodes.paragraph.create();
  helperLines.add(line);
  tr.insert(pos, line);
  return caretAt(tr, pos + 1);
}

// Puts the caret on an empty line after the top-level block that holds `pos` when that block is closed,
// reusing an empty textblock that already follows. `code`: also after code.
export function lineAfter(tr, pos, view, code = false) {
  const { doc } = tr;
  const index = doc.resolve(pos).index(0);
  const top = doc.maybeChild(index);
  if (!top) return false;
  const end = doc.resolve(0).posAtIndex(index + 1);
  if (!(code && top.type.spec.code) && !isWhole(top, end - top.nodeSize, view)) return false;
  const next = doc.nodeAt(end);
  if (next && next.isTextblock && !next.content.size) caretAt(tr, end + 1);
  else newLine(tr, end);
  return true;
}

/** Puts the caret at the start of the note's text: on a line above a first block that has no place for it. */
export function noteStart(tr, view) {
  const first = tr.doc.firstChild;
  if (first.type.name !== 'table' && isWhole(first, 0, view)) return newLine(tr, 0);
  return tr.setSelection(Selection.atStart(tr.doc));
}

// The caret on the first line after the block `node` at `pos` (dir -1: before it) that has room for it, or on a new one.
// null in a table cell, where a new line would be part of the note.
function besideBlock(tr, pos, node, view, dir = 1) {
  const $edge = tr.doc.resolve(dir < 0 ? pos : pos + node.nodeSize);
  if ($edge.parent.type.spec.tableRole) return null;
  const next = Selection.findFrom($edge, dir, true);
  if (next && !isShut(next.$head.parent, next.$head.before(), view)) return tr.setSelection(next);
  const at = !$edge.depth ? $edge.pos : dir < 0 ? $edge.before(1) : $edge.after(1);
  return newLine(tr, at).setMeta('addToHistory', false);
}

/** Takes the caret off a selected piece, to go on after it: the next letter typed would take its place. */
export function leaveSelected(tr, view) {
  const { node, from, to } = tr.selection;
  if (node?.isInline) caretAt(tr, to);
  else if (node) besideBlock(tr, from, node, view);
  return tr;
}

// Selects a block: a card or a picture in its line, anything else as a whole (for a table that is all its cells).
function select(tr, pos, node) {
  return tr.setSelection(NodeSelection.create(tr.doc, isMediaLine(node) ? pos + 1 : pos)).scrollIntoView();
}

// The closed block right before (dir -1) or after (dir 1) `pos`, also as the last one in a list or a quote: { pos, node }.
function closedAt(doc, pos, dir, view) {
  const $pos = doc.resolve(pos);
  let node = dir < 0 ? $pos.nodeBefore : $pos.nodeAfter;
  let at = dir < 0 && node ? pos - node.nodeSize : pos;
  while (node && !isWhole(node, at, view)) {
    if (node.isTextblock || !node.childCount) return null;
    const child = dir < 0 ? node.lastChild : node.firstChild;
    at = dir < 0 ? at + node.nodeSize - 1 - child.nodeSize : at + 1;
    node = child;
  }
  return node && { pos: at, node };
}

/** What Backspace (dir -1) and Delete (dir 1) do next to a closed block, or with one selected; null for the usual. */
export function erase(state, dir, view) {
  const { doc, selection, tr } = state;
  const { $from, $cursor, node } = selection;
  if (node) {
    // A selected card or picture that has its line to itself takes the line with it, when there is text to go on in.
    if (!node.isInline || !isMediaLine($from.parent)) return null;
    const end = $from.after();
    if (!isText(doc.nodeAt(end), end, view)) return null;
    return caretAt(tr.delete($from.before(), end), $from.before() + 1).scrollIntoView();
  }
  const line = $cursor?.parent;
  if (!line || !$cursor.depth || line.type.spec.code) return null;
  // Right after or before a picture that has the line to itself.
  if (isMediaLine(line) && $cursor.parentOffset === (dir < 0 ? 1 : 0)) return select(tr, $cursor.before(), line);
  if ($cursor.parentOffset !== (dir < 0 ? 0 : line.content.size)) return null;
  const [from, to] = [$cursor.before(), $cursor.after()];
  const block = closedAt(doc, dir < 0 ? from : to, dir, view);
  if (!block) return null;
  const index = $cursor.index(-1);
  if (line.content.size || !$cursor.node(-1).canReplace(index, index + 1)) return select(tr, block.pos, block.node);
  // An empty line: between two things it just goes, and the caret stays where it is on the screen, before the text
  // that moves up. As the last line it stays, to go on in once the block is deleted.
  const next = doc.resolve(to).nodeAfter;
  if (dir < 0 && !next) return select(tr, block.pos, block.node);
  tr.delete(from, to);
  if (dir < 0 && isText(next, to, view)) return caretAt(tr, from + 1).scrollIntoView();
  return select(tr, dir < 0 ? block.pos : block.pos - line.nodeSize, block.node);
}

const key = new PluginKey('closedBlocks');

/** Marks a transaction whose caret may go inside a drawing's folded source, which then opens (see views/code.jsx). */
export const goInside = (tr) => tr.setMeta(key, 'inside');
/** Takes the caret out of the block at `pos`, whose source is about to fold away. */
export function leaveBlock(editor, pos) {
  const { state, view } = editor;
  const node = state.doc.nodeAt(pos);
  const { from, to } = state.selection;
  const tr = node && from > pos && to < pos + node.nodeSize && besideBlock(state.tr, pos, node, view);
  if (tr) view.dispatch(tr);
}

// The caret where it can't be seen: on its way to the next line that shows it, or null. `was`: the place in the document
// on screen of a place in this one; `from`: where the caret came from there, to go on in that direction. (A card's line does have a place after the card, but no browser shows a caret there.)
function wayOut(state, view, was = (pos) => pos, from = 0) {
  const { selection, tr } = state;
  const { $head, $anchor } = selection;
  if (!(selection instanceof TextSelection) || !$head.depth || key.getState(state) === $head.before()) return null;
  const pos = $head.before();
  const node = $head.parent;
  if (selection.empty) return node.childCount && (isCardLine(node) || isFolded(node, was(pos), view)) ? besideBlock(tr, pos, node, view, from >= was(pos) + node.nodeSize ? -1 : 1) : null;
  // Selecting on past a drawing takes in all of it or nothing.
  if ($anchor.sameParent($head) || !isFolded(node, was(pos), view)) return null;
  const edge = $anchor.pos < $head.pos ? $head.end() : $head.start();
  return edge === $head.pos ? null : tr.setSelection(TextSelection.create(state.doc, $anchor.pos, edge));
}

// The arrow keys, up (dir -1) or down, over the last block (or the first): to a line of its own on the other side.
function stepOver(view, dir) {
  const { doc, selection, tr } = view.state;
  const { $cursor } = selection;
  if ($cursor?.depth !== 1 || !view.endOfTextblock(dir < 0 ? 'up' : 'down')) return false;
  let index = $cursor.index(0) + dir;
  let pos = dir < 0 ? $cursor.before() : $cursor.after();
  if (!doc.maybeChild(index)) return false;
  for (let node; (node = doc.maybeChild(index)); index += dir) {
    if (!isShut(node, dir < 0 ? pos - node.nodeSize : pos, view)) return false;
    pos += dir * node.nodeSize;
  }
  view.dispatch(newLine(tr, pos).setMeta('addToHistory', false).scrollIntoView());
  return true;
}

// Arrow down at the end of code: to what is below, or to a line of its own at the end of the note. (The library's own key
// makes an empty line in the quote or the list item that the code is the last thing in.)
function belowCode(view) {
  const { doc, selection, tr } = view.state;
  const { $cursor } = selection;
  if (!$cursor?.parent.type.spec.code || $cursor.parentOffset < $cursor.parent.content.size) return false;
  const next = Selection.findFrom(doc.resolve($cursor.after()), 1);
  if (next) tr.setSelection(next);
  else newLine(tr, doc.content.size).setMeta('addToHistory', false);
  view.dispatch(tr.scrollIntoView());
  return true;
}

function lineAtEnd(view) {
  const { doc, tr } = view.state;
  if (!lineAfter(tr, doc.content.size - doc.lastChild.nodeSize, view)) return false;
  view.dispatch(tr.setMeta('addToHistory', false).scrollIntoView());
  return true;
}

export const ClosedBlocks = Extension.create({
  name: 'closedBlocks',
  priority: 1100, // before the editor's own Backspace, which would join lines
  addKeyboardShortcuts() {
    const { editor } = this;
    const run = (tr) => {
      if (tr) editor.view.dispatch(tr);
      return !!tr;
    };
    // (Backspace right after "# " or "- " takes that back first, as everywhere.)
    const back = () => editor.commands.undoInputRule() || run(erase(editor.state, -1, editor.view));
    const del = () => run(erase(editor.state, 1, editor.view));
    // Enter with one selected goes on below it.
    const enter = () => {
      const { selection, tr } = editor.state;
      return !!selection.node && lineAfter(tr, selection.from, editor.view) && run(tr.scrollIntoView());
    };
    return {
      ...Object.fromEntries(['Backspace', 'Mod-Backspace', 'Shift-Backspace', 'Alt-Backspace'].map((k) => [k, back])),
      ...Object.fromEntries(['Delete', 'Mod-Delete', 'Alt-Delete'].map((k) => [k, del])),
      Enter: enter,
      ArrowUp: () => stepOver(editor.view, -1),
      ArrowDown: () => belowCode(editor.view) || stepOver(editor.view, 1),
      'Ctrl-End': () => lineAtEnd(editor.view),
      'Meta-ArrowDown': () => lineAtEnd(editor.view),
    };
  },
  addProseMirrorPlugins: () => {
    let view = null;
    return [
      new Plugin({
        key,
        // Where the block is whose source the caret went into on purpose, while it is in there.
        state: {
          init: () => null,
          apply(tr, inside, _old, state) {
            const { $head } = state.selection;
            const now = $head.parent.type.spec.code ? $head.before() : null;
            if (tr.getMeta(key) === 'inside') return now;
            return inside !== null && now === tr.mapping.map(inside) ? now : null;
          },
        },
        view: (v) => {
          view = v;
          return { destroy: () => (view = null) };
        },
        appendTransaction(trs, old, state) {
          if (!view?.editable || !trs.some((tr) => tr.selectionSet || tr.docChanged)) return null;
          // The page still shows the document as it was before these transactions.
          const was = (pos) => trs.reduceRight((p, tr) => tr.mapping.invert().map(p), pos);
          // (A tap on a drawing goes below it, wherever the caret was.)
          return wayOut(state, view, was, trs.some((tr) => tr.getMeta('pointer')) ? 0 : old.selection.head);
        },
        props: {
          handleDOMEvents: {
            // A note opens with the caret at its start, before its drawings are there.
            focus(v) {
              const tr = v.editable && wayOut(v.state, v);
              if (tr) v.dispatch(tr);
              return false;
            },
            // In a note that starts with a closed block, Chromium has nothing selected right after the first click in it,
            // and the library waits a moment before it says what is. A letter typed before that would be lost.
            keydown(v) {
              if (v.hasFocus() && !v.root.getSelection().rangeCount) v.focus();
              return false;
            },
            // A phone's keyboard may tell of Backspace only here, not as a key. The browser would take the block away by
            // itself and join the lines around it, with a table even lose the text below.
            beforeinput(v, event) {
              const [dir, name] = { deleteContentBackward: [-1, 'Backspace'], deleteContentForward: [1, 'Delete'] }[event.inputType] || [];
              if (!dir || !event.cancelable || v.composing || !v.editable) return false;
              if (v.state.selection instanceof TextSelection && !erase(v.state, dir, v)) return false;
              const done = v.someProp('handleKeyDown', (f) => f(v, new KeyboardEvent('keydown', { key: name })));
              if (done) event.preventDefault();
              return !!done;
            },
          },
          // Safari, asked what is selected once a selected drawing is drawn again, says all from its folded source on.
          createSelectionBetween(v, $anchor, $head) {
            const [$from, $to] = [$anchor.min($head), $anchor.max($head)];
            if ($from.pos === $to.pos || !$from.parent.type.spec.code || $to.pos > $from.after() + 1) return null;
            const pos = $from.before();
            // (A module's block is drawn a moment later: until then it is the selected one.)
            const { node, from } = v.state.selection;
            return (node && from === pos) || isFolded($from.parent, pos, v) ? NodeSelection.create(v.state.doc, pos) : null;
          },
          // A tap in the empty space under a closed last block (say a note that is only a file card) opens a
          // line there, since there is no text position after the card for the browser to put the caret on.
          handleClick(v, _pos, event) {
            if (!v.editable) return false;
            const { doc, selection } = v.state;
            const last = doc.lastChild;
            const dom = v.nodeDOM(doc.content.size - last.nodeSize);
            if (!(dom instanceof Element)) return false;
            const { top, bottom } = dom.getBoundingClientRect();
            // Coming into the note has opened the line already, but the browser's own caret isn't in it yet: the first
            // letters typed would be lost.
            const open = selection.empty && selection.$head.parent === last && !last.childCount && event.clientY > top;
            if (!open && (event.clientY <= bottom || !lineAtEnd(v))) return false;
            v.focus();
            return true;
          },
        },
      }),
    ];
  },
});
