import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// Marks paragraphs that hold nothing but a voice note or a file card with the class "card-line", so
// the editor's styles can drop the empty lines ProseMirror keeps around an inline node for the caret.
// What the caret and the keys do around them is in closedBlocks.js.
const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const isCard = (n) => n.type.name === 'attachment' || (n.type.name === 'image' && AUDIO_RE.test(n.attrs.src || ''));
const alone = (node) => (node?.type.name === 'paragraph' && node.childCount === 1 ? node.firstChild : null);
export const isCardLine = (node) => !!alone(node) && isCard(node.firstChild);
/** A paragraph that is a picture, a voice note or a file card and nothing else. */
export const isMediaLine = (node) => isCardLine(node) || alone(node)?.type.name === 'image';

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
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});
