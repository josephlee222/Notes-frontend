import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { NodeSelection, Plugin, PluginKey, Selection, TextSelection } from '@tiptap/pm/state';
import { isEnter } from '../../keys';
import { rebase } from '../../merge';
import { leaveSelected, lineAfter } from './closedBlocks';

// Raw Markdown in the text (extensions/raw.js), changed as text in a window (views/raw.jsx). A tap opens it, or Enter
// when it is selected. What it says when it is done becomes ordinary parts of the note, as far as the editor has them.

const key = new PluginKey('rawEdit');
const isRaw = (node) => /^raw(?:Block|Inline)$/.test(node?.type.name);

/** The raw piece in the window: { pos, src }, with the text it had when it was opened. null when none is. */
export const openedRaw = (state) => key.getState(state);
/** Closes the window. The caret goes on after the piece, not in its place. */
export const closeRaw = (tr, view) => leaveSelected(tr, view).setMeta(key, 'close');
const openRaw = ({ state, dispatch }, node, pos) => dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)).setMeta(key, { pos, src: node.attrs.src }));

export const RawEdit = Extension.create({
  name: 'rawEdit',
  priority: 1200,
  addProseMirrorPlugins: () => [
    new Plugin({
      key,
      state: {
        init: () => null,
        apply(tr, open) {
          const now = tr.getMeta(key);
          if (now) return now === 'close' ? null : now;
          return open && { ...open, pos: tr.mapping.map(open.pos) };
        },
      },
      props: {
        handleClickOn(view, _pos, node, at, e, direct) {
          if (!direct || !isRaw(node) || !view.editable || e.button || e.shiftKey || e.ctrlKey || e.metaKey) return false;
          openRaw(view, node, at);
          return true;
        },
        handleKeyDown(view, e) {
          const { node, from } = view.state.selection;
          if (!isEnter(e) || !isRaw(node) || !view.editable) return false;
          openRaw(view, node, from);
          return true;
        },
      },
    }),
  ],
});

/** Puts `draft` in the place of the open piece: one step to undo, with the caret after it. null when nothing changed. */
export function saveRaw(state, bridge, draft) {
  const { pos, src } = openedRaw(state);
  if (draft === src) return null;
  const { doc } = state;
  const node = doc.nodeAt(pos);
  const tr = closeHistory(state.tr);
  // (Someone else can have taken it away meanwhile. Then the text comes back there, as it is now.)
  if (!isRaw(node)) return putBlocks(tr, bridge, afterBlock(doc.resolve(pos)), 0, draft);
  const text = rebase(src, draft, node.attrs.src);
  if (text === node.attrs.src) return null;
  if (!node.isInline) return putBlocks(tr, bridge, pos, 1, text);
  const line = text.replace(/\s*\n\s*/g, ' ').trim();
  const content = line ? inLine(bridge, doc, pos, line, node) : [];
  tr.replaceWith(pos, pos + 1, content);
  return tr.setSelection(TextSelection.create(tr.doc, tr.mapping.map(pos + 1))).scrollIntoView();
}

const afterBlock = ($pos) => ($pos.depth ? $pos.after(1) : $pos.pos);

function putBlocks(tr, bridge, pos, size, text) {
  const { doc } = tr;
  const { nodes } = doc.type.schema;
  const $pos = doc.resolve(pos);
  const index = $pos.index();
  let blocks = text.trim() ? read(bridge, doc, pos, text) : [];
  if (text.trim() && !(blocks.length && blocks.every((b) => $pos.parent.canReplaceWith(index, index + size, b.type)))) blocks = [nodes.rawBlock.create({ src: text })];
  if (!blocks.length && $pos.parent.childCount === size) blocks = [nodes.paragraph.create()];
  tr.replaceWith(pos, pos + size, blocks);
  const end = blocks.reduce((at, b) => at + b.nodeSize, pos);
  const $end = tr.doc.resolve(end);
  const last = blocks.at(-1);
  if (last && (last.isAtom || last.type.name === 'table') && $end.nodeAfter?.isTextblock) tr.setSelection(TextSelection.create(tr.doc, end + 1));
  else if (!last || !lineAfter(tr, end - 1)) tr.setSelection(Selection.findFrom($end, -1, true) || Selection.near($end));
  return tr.scrollIntoView();
}

// The pieces of a line of Markdown, looking like the raw one in whose place they come.
function inLine(bridge, doc, pos, line, node) {
  // (After a letter, or "# x" would be a heading.)
  const [first, ...more] = read(bridge, doc, pos, `a ${line}`);
  if (more.length || first?.type.name !== 'paragraph') return [node.type.create({ src: line }, null, node.marks)];
  return first.content.cut(2).content.map((n) => n.mark(node.marks.reduce((marks, m) => m.addToSet(marks), n.marks)));
}

// Markdown as blocks, read as a part of this note: where [1] leads and what [^1] says can stand in another raw block.
// And it is the start of a note only at the start of this one.
const REST = '<!-- -->';
const DEFINES = /^\s*\[[^\]\n]+\]:/m;
function read(bridge, doc, pos, text) {
  const lead = pos ? `${REST}\n\n` : '';
  const defined = [];
  doc.forEach((node, at) => at !== pos && isRaw(node) && DEFINES.test(node.attrs.src) && defined.push(node.attrs.src));
  const rest = defined.length ? bridge.fragment([REST, ...defined].join('\n\n')).length : 0;
  const blocks = bridge.fragment(lead + [text, ...(rest ? [REST, ...defined] : [])].join('\n\n'));
  // (An open code block takes in all that comes after it.)
  if (rest && blocks.at(-rest)?.attrs.src !== REST) return bridge.fragment(lead + text).slice(pos ? 1 : 0);
  return blocks.slice(pos ? 1 : 0, blocks.length - rest);
}
