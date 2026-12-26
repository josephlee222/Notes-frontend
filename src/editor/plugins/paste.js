import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey, Selection } from '@tiptap/pm/state';
import { Fragment, Slice } from '@tiptap/pm/model';
import { findTable, handlePaste as fillCells } from '@tiptap/pm/tables';
import { headerCells, isInTable, sliceForCell } from '../tables';
import { copyText, looksLikeMarkdown, readText, textSlice } from '../clipboard/plainText';
import { takesFiles } from '../clipboard/takesFiles';
import { lineAfter } from './closedBlocks';

// Copying, pasting and dropping (the work itself is in ../clipboard):
//  - files (pictures, voice notes, documents) go to options.onFiles, which uploads them;
//  - HTML from other programs is tidied first (clipboard/html.js), then read by the schema's own rules;
//  - plain text that looks like Markdown is read as Markdown, so a note copied from somewhere else (or from Source
//    mode) arrives formatted; so is what comes from a code editor, whose HTML is only colours. Program text becomes a
//    code block. Other plain text keeps its lines and paragraphs;
//  - Ctrl+Shift+V always takes the plain text as it is, and in code everything is text;
//  - into a table cell, text goes in as lines, and a table fills the cells from there.

export function markdownSlice(bridge, text, { block = false } = {}) {
  const nodes = bridge.fragment(text);
  if (!nodes.length) return null;
  const frag = Fragment.from(nodes);
  // One paragraph goes into the line where the caret is, rather than as a block of its own.
  const inline = !block && nodes.length === 1 && nodes[0].type.name === 'paragraph';
  return new Slice(frag, inline ? 1 : 0, inline ? 1 : 0);
}

// clipboard/html.js, fetched once someone is writing.
let html = null;
const loadHtml = () =>
  import('../clipboard/html').then(
    (m) => (html = m),
    () => (html = { cleanHtml: (h) => h, editorCopy: () => null }), // offline and not stored: as it comes
  );

// The language VS Code says it copied, in the browsers that pass that on.
const NAMES = { javascriptreact: 'jsx', typescriptreact: 'tsx', shellscript: 'bash', jsonc: 'json' };
const PROSE = /^(markdown|mdx|plaintext)$/;
function vscodeLanguage(cd) {
  try {
    const { mode } = JSON.parse(cd.getData('vscode-editor-data'));
    return NAMES[mode] || mode || null;
  } catch {
    return null;
  }
}

// A list of several items that comes in where there is text: all of them stay items, rather than the first one running
// into that text (and losing its tick).
const isWholeList = (slice) => /List$/.test(slice.content.firstChild?.type.name) && slice.content.firstChild.childCount > 1;
const wholeList = (slice, $at) => (isWholeList(slice) && $at.parent.isTextblock && $at.parent.content.size ? new Slice(closed(slice.content), 0, 0) : slice);
// (The first and the last item of a slice may lack what every item has: "<li></li>", or a sub-list alone.)
const closed = (fragment) =>
  Fragment.from(
    fragment.content.map((node) => {
      if (node.isLeaf || node.isTextblock) return node;
      const inside = closed(node.content);
      return node.copy((node.type.contentMatch.fillBefore(inside, true) || Fragment.empty).append(inside));
    }),
  );

// … and in a list of the same kind they are further items of it: after the one with the caret, before it or in its place.
function itemsInList(tr, slice) {
  const { $from, $to } = tr.selection;
  const list = slice.content.firstChild;
  const item = $from.node(-1)?.type;
  if (!isWholeList(slice) || slice.content.childCount > 1 || list.firstChild.type !== item || !$from.sameParent($to) || $from.index(-1)) return null;
  tr.deleteSelection();
  let { $from: $at } = tr.selection;
  const depth = $at.depth - 1;
  let from = $at.before(depth);
  let to = from;
  if (!$at.parent.content.size && $at.node(depth).childCount === 1) to = $at.after(depth);
  else if ($at.parentOffset === $at.parent.content.size) from = to = $at.after(depth);
  else if ($at.parentOffset) {
    tr.split($at.pos, 2);
    from = to = tr.doc.resolve($at.pos).after(depth);
  }
  const items = closed(list.content);
  tr.replaceWith(from, to, items);
  return tr.setSelection(Selection.near(tr.doc.resolve(from + items.size), -1));
}

const isWords = ({ content }) => content.childCount === 1 && (content.firstChild.isText || (content.firstChild.isTextblock && content.firstChild.content.content.every((n) => n.isText)));

// Puts a slice in at the caret, as one step to undo. `rules`: web addresses in it become links and the like.
function put(view, e, slice, rules = true) {
  const { state } = view;
  if (isInTable(state)) {
    slice = sliceForCell(slice, state.schema);
    if (fillCells(view, e, slice)) return true;
  }
  const tr = (itemsInList(state.tr, slice) || state.tr.replaceSelection(wholeList(slice, state.selection.$from))).scrollIntoView().setMeta('paste', true);
  view.dispatch(rules ? tr.setMeta('uiEvent', 'paste') : tr);
  return true;
}

// The caret after a paste, when what came in ends with a block: the library puts it at the start of the text below, and
// what is typed next would run into that. It goes to the end of the pasted text, or to a line below a table, code or a
// card.
function caretAfter(trs, state, view) {
  let [from, end] = [null, null];
  for (const tr of trs) {
    if (end !== null) [from, end] = [tr.mapping.map(from, -1), tr.mapping.map(end, -1)];
    if (tr.getMeta('paste')) tr.mapping.maps.at(-1)?.forEach((_from, _to, start, to) => ([from, end] = [start, to]));
  }
  const { selection, tr } = state;
  if (end === null || !selection.empty || selection.head <= end) return null;
  const $end = state.doc.resolve(end);
  if (!$end.depth && lineAfter(tr, end - 1, view, true)) return tr;
  const last = Selection.findFrom($end, -1, true);
  return last && last.head > from ? tr.setSelection(last) : null;
}

export const Paste = Extension.create({
  name: 'notePaste',
  addOptions: () => ({ getBridge: () => null, onFiles: null }),
  addProseMirrorPlugins() {
    const opts = this.options;
    let dropAt = null; // under the pointer, while a drop is handled: the caret can be somewhere else
    let asText = false; // the paste being handled is Ctrl+Shift+V
    let own = false; // … comes from this editor
    let page = null;
    const readMarkdown = (view, e, text) => {
      const bridge = opts.getBridge();
      const slice = bridge && looksLikeMarkdown(text) && markdownSlice(bridge, text);
      return !!slice && put(view, e, slice);
    };
    return [
      new Plugin({
        key: new PluginKey('notePaste'),
        view: (view) => {
          page = view;
          return {};
        },
        appendTransaction: (trs, _old, state) => caretAfter(trs, state, page),
        props: {
          handleDOMEvents: {
            focus() {
              if (!html) loadHtml();
              return false;
            },
            drop(view, e) {
              dropAt = view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos ?? null;
              setTimeout(() => (dropAt = null));
              return false;
            },
          },
          clipboardTextSerializer: (slice, view) => copyText(slice, view.state.selection.$from),
          clipboardTextParser: (text, $at) => textSlice(text, $at),
          transformPastedHTML(h) {
            own = h.includes('data-pm-slice');
            // (The reader passes over a line break at the end of a paragraph, and a line that was cut with its end would run
            // into the next one.)
            if (own) return h.replaceAll('<br></p>', '<br><span></span></p>');
            try {
              return html ? html.cleanHtml(h) : h;
            } catch {
              return h; // rather as it comes than not at all
            }
          },
          transformPasted(slice, { state }, plain) {
            asText = !!plain;
            const $at = dropAt == null ? state.selection.$head : state.doc.resolve(dropAt);
            const table = findTable($at);
            if (table) return headerCells(sliceForCell(slice, state.schema), $at.index(table.depth));
            return own || plain ? slice : wholeList(slice, $at);
          },
          handlePaste(view, e, slice) {
            const cd = e.clipboardData;
            if (!cd) return false;
            view.dispatch(closeHistory(view.state.tr)); // one step to undo, also right after typing
            if (opts.onFiles && takesFiles(cd)) {
              opts.onFiles(cd.files);
              return true;
            }
            const { $from } = view.state.selection;
            const markup = cd.getData('text/html');
            const plain = cd.getData('text/plain');
            // Inside code, text stays text.
            if ($from.parent.type.spec.code) return false;
            if (asText) return put(view, e, slice, false);
            // (Words, that is: a list, lines or a picture have no place in the code of a line, and it goes on right behind it, too.)
            if (plain && isWords(slice) && $from.marks().some((m) => m.type.spec.code)) return put(view, e, textSlice(plain, $from), false);
            const text = readText(plain);
            if (!markup) return readMarkdown(view, e, text);
            if (!html) {
              // A moment too early. (The event forgets what it holds once it is over.)
              const kept = new Map([...cd.types].map((type) => [type, cd.getData(type)]));
              const again = { ...e, clipboardData: { files: [], types: [...kept.keys()], getData: (type) => kept.get(type) || '' } };
              loadHtml().then(() => !view.isDestroyed && view.pasteHTML(markup, again));
              return true;
            }
            const copy = text && html.editorCopy(markup);
            if (!copy) return !own && isWholeList(slice) && put(view, e, slice);
            const language = vscodeLanguage(cd);
            const { schema } = view.state;
            // (Always a slice of our own: the code block's own plugin would make one of a single word, too.)
            if (copy.text.includes('\n') && (language ? !PROSE.test(language) : copy.code) && !isInTable(view.state))
              return put(view, e, new Slice(Fragment.from(schema.nodes.codeBlock.create({ language }, schema.text(copy.text))), 0, 0), false);
            return readMarkdown(view, e, text) || put(view, e, textSlice(plain, $from));
          },
          handleDrop(view, e) {
            if (!opts.onFiles || !takesFiles(e.dataTransfer)) return false;
            const { files } = e.dataTransfer;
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
