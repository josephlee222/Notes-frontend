import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { ReplaceStep } from '@tiptap/pm/transform';
import { Box } from '@mui/material';
import { editorExtensions } from './extensions';
import { MarkdownBridge } from './markdown/bridge';
import { editorSx } from './editorStyles';
import { withViews } from './views';
import { NoteViewContext } from './views/context';
import { Overlays, overlaysKey } from './plugins/overlays';
import { Paste, markdownSlice } from './plugins/paste';
import { insertAtTable, isInTable, putTable, removeTable, tableAt } from './tables';
import { CodeHighlight } from './plugins/highlight';
import { CardLines, lineAfter } from './plugins/cardLines';
import { keyboardInset } from '../keyboardInset';
import { shiftOffset } from '../merge';
import { LinkClicks } from './plugins/links';
import { useWideMath } from '../markdown/wideMath';
import { t } from '../i18n';

const NO_CONTEXT = {};

// The WYSIWYG note editor. Takes and gives Markdown: `value` is the note's text and `onChange` gets
// the new text after each edit. Only blocks that were edited are written out again (see
// markdown/bridge.js), so untouched parts of the note never change.
//
// Text that changes from outside (someone else typing in a live note, a restored version) replaces
// only the blocks that differ, so the caret, undo and the rest of the note stay put. While the
// keyboard is composing a word (Android, iOS, CJK input), outside changes wait until it's done.
//
// The ref is the note page's way in (see EDITOR_API below): selection and text as Markdown offsets,
// formatting commands and inserting Markdown, so the page works the same with this editor and the
// plain Markdown field.
//
//   context   for node views: { imageSizes, openWiki(title), wikiExists(title), readOnly }
//   cursors   other people's carets in a live note: [{ head, anchor, color, display_name, client }]
//             (Markdown offsets, as live.js gives them)
//   flash     { start, end, key }: briefly highlight that range of the Markdown
//   onFiles   pasted or dropped files
//   onKeyDown return true to stop the editor handling a key (the [[ picker uses Enter and Tab)
//   onCaret   called after the caret moves or the text changes
//   onReady   called with the editor once the note's text is in it (and with null when it goes)
//   onTrouble called with 'plain' when part of the note could only be written without its formatting, with
//             'unsaved' when an edit couldn't be written at all, and with null once all is well again
const WysiwygEditor = forwardRef(function WysiwygEditor(
  { value, onChange, placeholder = '', readOnly = false, autoFocus = false, sx, context = NO_CONTEXT, cursors = null, flash = null, onFiles, onKeyDown, onCaret, onReady, onTrouble },
  ref,
) {
  const last = useRef(null);
  const loadedInto = useRef(null); // the editor instance the Markdown was last loaded into
  const bridgeRef = useRef(null);
  const pending = useRef(null); // outside text waiting for the keyboard to finish composing
  // Text this editor handed out that the page may still pass back: React can render with an older
  // value while typing runs ahead of it, and that isn't a change from outside.
  const sent = useRef([]);
  const cb = useRef({});
  const trouble = useRef(null);
  const tellTrouble = (kind) => {
    if (kind !== trouble.current) cb.current.onTrouble?.((trouble.current = kind));
  };
  useLayoutEffect(() => {
    cb.current = { onChange, onFiles, onKeyDown, onCaret, onReady, onTrouble };
  });
  // oxlint-disable-next-line react/preserve-manual-memoization -- see the Paste line below
  const extensions = useMemo(
    () => [
      ...withViews(editorExtensions({ placeholder })),
      Overlays,
      CodeHighlight,
      CardLines,
      LinkClicks,
      // The paste plugin calls these later, on paste and drop; nothing reads the refs while rendering.
      // oxlint-disable-next-line react/refs
      Paste.configure({ getBridge: () => bridgeRef.current, onFiles: (files) => cb.current.onFiles?.(files) }),
    ],
    [placeholder],
  );

  const editor = useEditor(
    {
      extensions,
      editable: !readOnly,
      autofocus: autoFocus ? 'end' : false,
      // The editor draws itself; React doesn't need to re-render on every keystroke.
      shouldRerenderOnTransaction: false,
      immediatelyRender: true,
      editorProps: {
        // Keeps the caret clear of the sticky title bar and the toolbar (which sits on the keyboard) when scrolled to.
        scrollMargin: { top: 72, bottom: 72, left: 5, right: 5 },
        scrollThreshold: { top: 72, bottom: 72, left: 0, right: 0 },
        // ProseMirror scrolls within the layout viewport; where a keyboard covers the page without resizing
        // it (iOS), bring the caret up above the keyboard and the toolbar instead.
        handleScrollToSelection: (view) => {
          const inset = keyboardInset();
          if (!inset) return false;
          const limit = window.innerHeight - inset - 72;
          const { bottom } = view.coordsAtPos(view.state.selection.head);
          if (bottom <= limit) return false;
          window.scrollBy(0, bottom - limit);
          return true;
        },
        attributes: { class: 'wysiwyg', spellcheck: 'true', 'aria-label': t('Note text'), 'aria-multiline': 'true', role: 'textbox' },
        handleKeyDown: (_view, e) => cb.current.onKeyDown?.(e) === true,
        handleDOMEvents: {
          compositionend: () => {
            flushPending();
            return false;
          },
        },
      },
      onUpdate: ({ editor: e, transaction }) => {
        if (transaction.getMeta('fromMarkdown') || loadedInto.current !== e) return;
        let md;
        try {
          md = bridgeRef.current.toMarkdown(e.state.doc);
        } catch (err) {
          // Never quietly: the text on screen is ahead of what is saved until an edit works again.
          console.error(err);
          tellTrouble('unsaved');
          return;
        }
        tellTrouble(bridgeRef.current.plain ? 'plain' : null);
        if (md !== last.current) {
          let out = md;
          // Someone else's change is waiting for this word to finish: hand out this edit made on their
          // text, so it doesn't undo theirs.
          if (pending.current != null) out = pending.current = rebase(last.current, md, pending.current);
          last.current = md;
          sent.current.push(out);
          if (sent.current.length > 64) sent.current.shift();
          cb.current.onChange?.(out);
        }
        cb.current.onCaret?.();
        if (pending.current != null) flushPending();
      },
      onSelectionUpdate: ({ transaction }) => {
        if (!transaction.docChanged) cb.current.onCaret?.();
      },
    },
    [extensions],
  );
  const editorRef = useRef(editor);
  useLayoutEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Markdown from outside -> the editor.
  const applyRef = useRef(null);
  // Applies waiting outside text once the keyboard has finished composing (ProseMirror finishes its
  // own work on compositionend first, so this runs just after).
  const flushTimer = useRef(null);
  const flushPending = () => {
    clearTimeout(flushTimer.current);
    let tries = 0;
    const run = () => {
      const view = editorRef.current?.view;
      if (pending.current == null || !view || view.isDestroyed) return;
      if (view.composing) {
        if (++tries < 40) flushTimer.current = setTimeout(run, 50);
        return;
      }
      const md = pending.current;
      pending.current = null;
      applyRef.current?.(md);
    };
    flushTimer.current = setTimeout(run, 0);
  };
  const apply = useCallback(
    (md) => {
      if (!editor || editor.isDestroyed) return;
      if (!bridgeRef.current || bridgeRef.current.schema !== editor.schema) bridgeRef.current = new MarkdownBridge({ schema: editor.schema });
      const bridge = bridgeRef.current;
      const { state, view } = editor;
      const fresh = loadedInto.current !== editor || last.current == null;
      if (!fresh && view.composing) {
        pending.current = md;
        flushPending();
        return;
      }
      pending.current = null;
      sent.current = [];
      const before = last.current;
      last.current = md;
      loadedInto.current = editor;
      if (fresh) {
        const doc = bridge.load(md);
        const tr = state.tr.replaceWith(0, state.doc.content.size, doc.content).setMeta('fromMarkdown', true).setMeta('addToHistory', false);
        view.dispatch(tr);
        bridge.adopt(editor.state.doc);
        cb.current.onReady?.(editor);
        return;
      }
      // Where the caret is, as a Markdown offset, before the change.
      const focused = view.hasFocus();
      const sel = state.selection;
      const caret = focused ? [bridge.posToOffset(state.doc, sel.anchor), bridge.posToOffset(state.doc, sel.head)] : null;
      const changes = bridge.splice(state.doc, md, focused);
      if (!changes) return;
      const tr = state.tr.setMeta('fromMarkdown', true).setMeta('addToHistory', false);
      for (const c of changes) tr.step(new ReplaceStep(c.from, c.to, c.slice));
      // A caret inside text that was replaced is put back at the same place in the Markdown. Anywhere else it stays with
      // the letter before it: what someone else types right there comes after it, so two people can write side by side.
      const inside = (p) => changes.some((c) => p > c.from && p < c.to);
      if (caret && (inside(sel.anchor) || inside(sel.head))) {
        const [a, h] = caret.map((o) => shiftOffset(before, md, o));
        bridge.adopt(tr.doc);
        const size = tr.doc.content.size;
        const pa = Math.min(bridge.offsetToPos(tr.doc, a), size);
        const ph = Math.min(bridge.offsetToPos(tr.doc, h), size);
        try {
          tr.setSelection(TextSelection.between(tr.doc.resolve(pa), tr.doc.resolve(ph)));
        } catch {
          /* keep the mapped selection */
        }
      } else if (sel instanceof TextSelection) {
        const [a, h] = [sel.anchor, sel.head].map((p) => tr.doc.resolve(tr.mapping.map(p, -1)));
        tr.setSelection(TextSelection.between(a, h));
      }
      if (state.storedMarks) tr.setStoredMarks(state.storedMarks); // bold was just switched on for the next letter
      view.dispatch(tr);
      bridge.adopt(editor.state.doc);
    },
    [editor],
  );
  useLayoutEffect(() => {
    applyRef.current = apply;
  }, [apply]);

  useEffect(() => {
    // TipTap can replace the editor instance (options changing); a new instance needs the text again.
    if (!editor || (value === last.current && loadedInto.current === editor && pending.current == null)) return;
    if (loadedInto.current === editor && pending.current == null) {
      const i = sent.current.lastIndexOf(value);
      if (i >= 0) {
        // An older value of ours, rendered late: the editor is already past it.
        sent.current = sent.current.slice(i);
        return;
      }
    }
    apply(value);
  }, [editor, value, apply]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!readOnly);
    editor.view.dom.setAttribute('aria-readonly', String(!!readOnly));
  }, [editor, readOnly]);
  useEffect(() => () => cb.current.onReady?.(null), []);

  // Other people's carets and the line flash, drawn as decorations.
  // (Only when they change: between updates they move along with the text.)
  const drawn = useRef(false);
  useEffect(() => {
    if (!editor || editor.isDestroyed || loadedInto.current !== editor) return;
    if (!cursors?.length && !drawn.current) return;
    drawn.current = !!cursors?.length;
    const bridge = bridgeRef.current;
    const doc = editor.state.doc;
    const list = (cursors || []).map((c) => {
      const head = bridge.offsetToPos(doc, c.head);
      const anchor = bridge.offsetToPos(doc, c.anchor);
      return { from: Math.min(head, anchor), to: Math.max(head, anchor), head, color: c.color || '#888', name: c.display_name || '', key: c.client };
    });
    editor.view.dispatch(editor.state.tr.setMeta(overlaysKey, { cursors: list }).setMeta('addToHistory', false));
  }, [editor, cursors]);
  useEffect(() => {
    if (!editor || editor.isDestroyed || loadedInto.current !== editor) return;
    const bridge = bridgeRef.current;
    const doc = editor.state.doc;
    const f = flash ? { from: bridge.offsetToPos(doc, flash.start), to: bridge.offsetToPos(doc, flash.end), key: flash.key } : null;
    editor.view.dispatch(editor.state.tr.setMeta(overlaysKey, { flash: f }).setMeta('addToHistory', false));
  }, [editor, flash]);

  // Text from outside (a sync, someone else, a restored version) goes in through this call, not through `value`:
  // that prop also brings back our own typing, rendered late, and can't tell the two apart when they are equal.
  const setMarkdown = useCallback((md) => {
    const late = sent.current.filter((s) => s !== md);
    applyRef.current?.(md);
    sent.current = late;
  }, []);
  useImperativeHandle(ref, () => editorApi(editor, bridgeRef, setMarkdown), [editor, setMarkdown]);

  // The page re-renders on every keystroke (it keeps the note's text); the editor's own tree, and its
  // large style sheet, only when something it shows changes.
  const boxRef = useRef(null);
  useWideMath(boxRef);
  const body = useMemo(
    () => (
      <NoteViewContext.Provider value={context}>
        <Box ref={boxRef} sx={[editorSx, ...(Array.isArray(sx) ? sx : [sx])]}>
          <EditorContent editor={editor} />
        </Box>
      </NoteViewContext.Provider>
    ),
    [context, sx, editor],
  );
  return body;
});

export default WysiwygEditor;

// An edit that turned `a` into `b`, made again on `p` (a version of `a` with someone else's changes).
function rebase(a, b, p) {
  let s = 0;
  const n = Math.min(a.length, b.length);
  while (s < n && a[s] === b[s]) s++;
  let e = 0;
  while (e < n - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const from = shiftOffset(a, p, s);
  const to = Math.max(from, shiftOffset(a, p, a.length - e));
  return p.slice(0, from) + b.slice(s, b.length - e) + p.slice(to);
}

const MARKS = { bold: 'toggleBold', italic: 'toggleItalic', strike: 'toggleStrike', code: 'toggleCode' };
const BLOCKS = {
  bulletList: 'toggleBulletList',
  orderedList: 'toggleOrderedList',
  taskList: 'toggleTaskList',
  blockquote: 'toggleBlockquote',
  codeBlock: 'toggleCodeBlock',
  horizontalRule: 'setHorizontalRule',
};

// EDITOR_API: what the note page uses (the same shape as its Markdown field adapter).
function editorApi(editor, bridgeRef, setMarkdown) {
  const ready = () => editor && !editor.isDestroyed && bridgeRef.current;
  const leaf = (n) => n.type.spec.renderText?.({ node: n }) ?? (n.attrs?.alt || n.attrs?.name || n.attrs?.target || n.attrs?.latex || '');
  return {
    editor,
    get bridge() {
      return bridgeRef.current;
    },
    get dom() {
      return editor?.view?.dom || null;
    },
    rich: true,
    // Shows this Markdown now, whatever was typed before it; the caret stays with the text around it.
    setMarkdown,
    hasFocus: () => !!editor && !editor.isDestroyed && editor.view.hasFocus(),
    focus: (opts) => editor?.commands.focus(undefined, opts),
    // [start, end] of the selection in the Markdown.
    selection() {
      if (!ready()) return null;
      const { state } = editor;
      const b = bridgeRef.current;
      return [b.posToOffset(state.doc, state.selection.from), b.posToOffset(state.doc, state.selection.to)];
    },
    select(start, end = start, { focus = true, scroll = true } = {}) {
      if (!ready()) return;
      const b = bridgeRef.current;
      const doc = editor.state.doc;
      const size = doc.content.size;
      const from = Math.min(b.offsetToPos(doc, start), size);
      const to = Math.min(b.offsetToPos(doc, end), size);
      let tr = editor.state.tr.setSelection(TextSelection.between(doc.resolve(from), doc.resolve(to)));
      if (scroll) tr = tr.scrollIntoView();
      editor.view.dispatch(tr);
      if (focus) editor.view.focus();
    },
    selectedText() {
      if (!ready()) return '';
      const { from, to } = editor.state.selection;
      return from === to ? '' : editor.state.doc.textBetween(from, to, '\n', leaf);
    },
    // The text of the current line up to the caret (atoms as their Markdown), for the [[ picker.
    textBefore() {
      if (!ready()) return '';
      const { $from, empty } = editor.state.selection;
      if (!empty || !$from.parent.isTextblock) return '';
      return $from.parent.textBetween(0, $from.parentOffset, '\n', leaf);
    },
    isActive: (name, attrs) => !!editor?.isActive(name, attrs),
    command(name, arg) {
      if (!editor) return false;
      // A table cell holds lines of text: no lists, headings or code blocks in it.
      if ((BLOCKS[name] || name === 'heading') && isInTable(editor.state)) return false;
      const chain = editor.chain().focus();
      if (MARKS[name]) return chain[MARKS[name]]().run();
      if (BLOCKS[name]) return chain[BLOCKS[name]]().run();
      if (name === 'heading') return chain.toggleHeading({ level: arg || 2 }).run();
      if (name === 'link') {
        if (!arg) return chain.extendMarkRange('link').unsetLink().run();
        const { empty } = editor.state.selection;
        if (empty && !editor.isActive('link')) return chain.insertContent({ type: 'text', text: arg.text || arg.href, marks: [{ type: 'link', attrs: { href: arg.href } }] }).run();
        return chain.extendMarkRange('link').setLink({ href: arg.href }).run();
      }
      if (name === 'undo') return chain.undo().run();
      if (name === 'redo') return chain.redo().run();
      return false;
    },
    // Markdown in at the caret (an upload, a table). Text that starts with a line break goes in as
    // blocks of its own (a picture on its own line); one paragraph otherwise joins the line. In a table cell only
    // text, pictures and files go in the cell; other blocks go after the table.
    insertMarkdown(md) {
      if (!ready()) return;
      const block = md.startsWith('\n');
      const slice = markdownSlice(bridgeRef.current, md.replace(/^\n+|\n+$/g, ''), { block });
      if (!slice) return;
      const inCell = !slice.openStart && tableAt(editor.state);
      const tr = inCell ? insertAtTable(editor.state, slice.content.content) : editor.state.tr.replaceSelection(slice);
      // An upload ends on a card; leave the caret on a fresh line after it so typing carries on.
      if (block && !isInTable(tr)) lineAfter(tr, tr.selection.head);
      editor.view.dispatch(tr.scrollIntoView());
      editor.view.focus();
    },
    // The table the caret is in as Markdown, or null.
    table() {
      const t = ready() && tableAt(editor.state);
      return t ? bridgeRef.current.serializeBlock(t.node) : null;
    },
    // Puts a table (Markdown) over the one the caret is in, else in at the caret, with the caret in its cell.
    saveTable(md) {
      if (!ready()) return;
      const tr = putTable(editor.state, bridgeRef.current.fragment(md)[0]);
      if (tr) editor.view.dispatch(tr);
      editor.view.focus();
    },
    deleteTable() {
      const tr = ready() && removeTable(editor.state);
      if (tr) editor.view.dispatch(tr);
      editor.view.focus();
    },
    insertText(text) {
      editor?.chain().focus().insertContent({ type: 'text', text }).run();
    },
    // Replaces the `count` characters before the caret with a note link (the [[ picker).
    insertWikiLink(target, count) {
      if (!editor) return;
      const { from } = editor.state.selection;
      const node = editor.schema.nodes.wikiLink.create({ target, alias: null });
      const start = Math.max(from - count, editor.state.selection.$from.start());
      // A "]]" typed after the caret already belongs to the link.
      const after = editor.state.doc.textBetween(from, Math.min(from + 2, editor.state.selection.$from.end()));
      const end = after === ']]' ? from + 2 : from;
      editor.view.dispatch(editor.state.tr.replaceWith(start, end, node).scrollIntoView());
      editor.view.focus();
    },
    // The editor position of a Markdown offset's block on screen (for scrolling to it).
    domAt(offset) {
      if (!ready()) return null;
      const pos = bridgeRef.current.offsetToPos(editor.state.doc, offset);
      try {
        const { node } = editor.view.domAtPos(pos);
        return node.nodeType === 3 ? node.parentElement : node;
      } catch {
        return null;
      }
    },
  };
}
