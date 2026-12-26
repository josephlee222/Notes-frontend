import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state';
import { Fragment, Slice } from '@tiptap/pm/model';
import { findTable, handlePaste as fillCells } from '@tiptap/pm/tables';
import { isInTable, sliceForCell } from '../tables';

// Pasting and dropping:
//  - files (pictures, voice notes, documents) go to options.onFiles, which uploads them;
//  - plain text that looks like Markdown is read as Markdown, so a note copied from somewhere else
//    (or from Source mode) arrives formatted. Text copied from web pages comes as HTML and is left to
//    the editor;
//  - into a table cell, text goes in as lines, and a table fills the cells from there.
const MD_HINT = /^(#{1,6} |\s*[-*+] |\s*\d+[.)] |> |```|\|.+\|\s*$)|\*\*[^*\n]+\*\*|\[\[[^\]\n]+\]\]|!?\[[^\]\n]*\]\([^)\n]+\)|📅\s*\d{4}-\d{2}-\d{2}|\$\$/m;

export function markdownSlice(bridge, text, { block = false } = {}) {
  const nodes = bridge.fragment(text);
  if (!nodes.length) return null;
  const frag = Fragment.from(nodes);
  // One paragraph goes into the line where the caret is, rather than as a block of its own.
  const inline = !block && nodes.length === 1 && nodes[0].type.name === 'paragraph';
  return new Slice(frag, inline ? 1 : 0, inline ? 1 : 0);
}

export const Paste = Extension.create({
  name: 'notePaste',
  addOptions: () => ({ getBridge: () => null, onFiles: null }),
  addProseMirrorPlugins() {
    const opts = this.options;
    let dropAt = null; // under the pointer, while a drop is handled: the caret can be somewhere else
    return [
      new Plugin({
        key: new PluginKey('notePaste'),
        props: {
          handleDOMEvents: {
            drop(view, e) {
              dropAt = view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? null;
              setTimeout(() => (dropAt = null));
              return false;
            },
          },
          transformPasted(slice, { state }) {
            const $at = dropAt == null ? state.selection.$head : state.doc.resolve(dropAt);
            return findTable($at) ? sliceForCell(slice, state.schema) : slice;
          },
          handlePaste(view, e) {
            const cd = e.clipboardData;
            if (!cd) return false;
            if (cd.files?.length && opts.onFiles) {
              opts.onFiles(cd.files);
              return true;
            }
            const html = cd.getData('text/html');
            const text = cd.getData('text/plain');
            const bridge = opts.getBridge();
            if (html || !text || !bridge || !MD_HINT.test(text)) return false;
            // Inside code, text stays text.
            if (view.state.selection.$from.parent.type.spec.code) return false;
            let slice = markdownSlice(bridge, text.replace(/\r\n?/g, '\n'));
            if (!slice) return false;
            if (isInTable(view.state)) {
              slice = sliceForCell(slice, view.state.schema);
              if (fillCells(view, e, slice)) return true;
            }
            view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView().setMeta('paste', true).setMeta('uiEvent', 'paste'));
            return true;
          },
          handleDrop(view, e) {
            const files = e.dataTransfer?.files;
            if (!files?.length || !opts.onFiles) return false;
            e.preventDefault();
            // Put the caret where the files were dropped, so they go there.
            const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
            if (at) view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(at.pos))));
            opts.onFiles(files);
            return true;
          },
        },
      }),
    ];
  },
});
