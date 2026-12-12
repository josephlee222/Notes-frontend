import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// Things drawn over the text that aren't part of the note: other people's carets and selections in a
// live note, and the amber flash on the line a note was opened at. Set with
//   tr.setMeta(overlaysKey, { cursors: [{ from, to, head, color, name, key }], flash: { from, to, key } })
// (editor positions); either part can be left out to keep it. They move along with edits.
export const overlaysKey = new PluginKey('overlays');

function build(doc, { cursors = [], flash = null }) {
  const out = [];
  const size = doc.content.size;
  const clamp = (p) => Math.max(0, Math.min(p, size));
  for (const c of cursors) {
    const from = clamp(Math.min(c.from, c.to));
    const to = clamp(Math.max(c.from, c.to));
    if (to > from) out.push(Decoration.inline(from, to, { class: 'live-sel', style: `background-color:${c.color}40` }, { cursor: c.key }));
    out.push(
      Decoration.widget(clamp(c.head), () => caret(c), {
        key: `caret:${c.key}:${c.color}:${c.name}:${c.from !== c.to}`,
        side: 1,
        ignoreSelection: true,
        // Not a place the local caret can stop at.
        marks: [],
      }),
    );
  }
  if (flash && flash.to >= flash.from) {
    const from = clamp(flash.from);
    const to = clamp(Math.max(flash.to, flash.from + 1));
    // A whole block's worth of flash reads better as a block highlight than as inline text.
    out.push(Decoration.inline(from, to, { class: 'line-flash', key: String(flash.key) }));
  }
  return DecorationSet.create(doc, out);
}

function caret(c) {
  const el = document.createElement('span');
  el.className = `live-caret${c.from !== c.to ? ' live-caret--sel' : ''}`;
  el.style.borderColor = c.color;
  el.setAttribute('aria-hidden', 'true');
  const tag = document.createElement('span');
  tag.className = 'live-name';
  tag.style.background = c.color;
  tag.textContent = c.name;
  el.appendChild(tag);
  return el;
}

export const Overlays = Extension.create({
  name: 'overlays',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: overlaysKey,
        state: {
          init: () => ({ cursors: [], flash: null, set: DecorationSet.empty }),
          apply(tr, prev, _old, state) {
            const meta = tr.getMeta(overlaysKey);
            if (meta) {
              const next = { cursors: meta.cursors ?? prev.cursors, flash: meta.flash !== undefined ? meta.flash : prev.flash };
              return { ...next, set: build(state.doc, next) };
            }
            if (!tr.docChanged) return prev;
            return { ...prev, set: prev.set.map(tr.mapping, tr.doc) };
          },
        },
        props: { decorations: (state) => overlaysKey.getState(state).set },
      }),
    ];
  },
});
