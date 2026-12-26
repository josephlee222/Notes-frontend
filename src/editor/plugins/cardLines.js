import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// Marks paragraphs that hold nothing but a voice note or a file card with the class "card-line", so
// the editor's styles can drop the empty lines ProseMirror keeps around an inline node for the caret.
const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const isCard = (n) => n.type.name === 'attachment' || (n.type.name === 'image' && AUDIO_RE.test(n.attrs.src || ''));
export const isCardLine = (node) => node?.type.name === 'paragraph' && node.childCount === 1 && isCard(node.firstChild);
// A block the caret can't be put after by tapping: a card line, a table, or an atom (maths, rule, raw HTML...).
const closed = (node) => isCardLine(node) || node.isAtom || node.type.name === 'table';

// Puts the caret on an empty line after the top-level block that holds `pos` when that block is closed,
// reusing an empty textblock that already follows. The new paragraph is a blank line in the note when more text follows,
// and isn't written at its end until typed into.
export function lineAfter(tr, pos) {
  const { doc } = tr;
  const index = doc.resolve(pos).index(0);
  const top = doc.maybeChild(index);
  if (!top) return false;
  const end = doc.resolve(0).posAtIndex(index + 1);
  const next = doc.nodeAt(end);
  if (!closed(top)) return false;
  if (next && next.isTextblock && !next.content.size) return tr.setSelection(TextSelection.create(doc, end + 1)), true;
  tr.insert(end, doc.type.schema.nodes.paragraph.create());
  tr.setSelection(TextSelection.create(tr.doc, end + 1));
  return true;
}

function build(doc) {
  const out = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    if (isCardLine(node)) out.push(Decoration.node(pos, pos + node.nodeSize, { class: 'card-line' }));
    return false;
  });
  return DecorationSet.create(doc, out);
}

const key = new PluginKey('cardLines');
export const CardLines = Extension.create({
  name: 'cardLines',
  addProseMirrorPlugins: () => [
    new Plugin({
      key,
      state: { init: (_c, state) => build(state.doc), apply: (tr, set) => (tr.docChanged ? build(tr.doc) : set) },
      props: {
        decorations: (state) => key.getState(state),
        // A tap in the empty space under a closed last block (say a note that is only a file card) opens a
        // line there, since there is no text position after the card for the browser to put the caret on.
        handleClick(view, _pos, event) {
          if (!view.editable) return false;
          const { doc } = view.state;
          const last = doc.lastChild;
          if (!last || !closed(last)) return false;
          const dom = view.nodeDOM(doc.content.size - last.nodeSize);
          if (!(dom instanceof Element) || event.clientY <= dom.getBoundingClientRect().bottom) return false;
          const tr = view.state.tr;
          lineAfter(tr, doc.content.size - last.nodeSize);
          view.dispatch(tr.scrollIntoView());
          view.focus();
          return true;
        },
      },
    }),
  ],
});
