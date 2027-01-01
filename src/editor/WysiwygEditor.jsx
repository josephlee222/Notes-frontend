import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { redoDepth, undoDepth } from '@tiptap/pm/history';
import { NodeSelection, Selection, TextSelection } from '@tiptap/pm/state';
import { Box } from '@mui/material';
import { editorExtensions } from './extensions';
import { MarkdownBridge } from './markdown/bridge';
import { outsideChange } from './outsideChange';
import { editorSx } from './editorStyles';
import { withViews } from './views';
import { RawDialog } from './views/raw';
import { NoteViewContext } from './views/context';
import { Overlays, overlaysKey } from './plugins/overlays';
import { Paste, markdownSlice } from './plugins/paste';
import { insertAtTable, isInTable, putTable, removeTable, tableAt } from './tables';
import { CodeHighlight } from './plugins/highlight';
import { CardLines } from './plugins/cardLines';
import { Chips } from './plugins/chips';
import { ClosedBlocks, goInside, leaveSelected, lineAfter, noteStart } from './plugins/closedBlocks';
import { keyboardInset } from '../keyboardInset';
import { rebase } from '../merge';
import { LinkClicks } from './plugins/links';
import { RawEdit } from './plugins/rawEdit';
import { isListOn } from './lists';
import { linkAt } from './extensions/links';
import { useWideMath } from '../markdown/wideMath';
import { closes } from './linkPicker';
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
//   onHistory called with { undo, redo } when whether there is something to take back or to bring back changes
const WysiwygEditor = forwardRef(function WysiwygEditor(
  { value, onChange, placeholder = '', readOnly = false, autoFocus = false, sx, context = NO_CONTEXT, cursors = null, flash = null, onFiles, onKeyDown, onCaret, onReady, onTrouble, onHistory },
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
    cb.current = { onChange, onFiles, onKeyDown, onCaret, onReady, onTrouble, onHistory };
  });
  const history = useRef({ undo: false, redo: false });
  const tellHistory = (state) => {
    const now = { undo: undoDepth(state) > 0, redo: redoDepth(state) > 0 };
    if (now.undo !== history.current.undo || now.redo !== history.current.redo) cb.current.onHistory?.((history.current = now));
  };
  // oxlint-disable-next-line react/preserve-manual-memoization -- see the Paste line below
  const extensions = useMemo(
    () => [
      ...withViews(editorExtensions({ placeholder })),
      Overlays,
      CodeHighlight,
      CardLines,
      ClosedBlocks,
      Chips,
      LinkClicks,
      RawEdit,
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
          // A press on a picture before the text had the caret: Firefox puts that at the beginning, ProseMirror back to
          // where it was and would go there, away from the picture. (lastPos: what the press has chosen, nothing yet.)
          if (view.input?.mouseDown?.lastPos < 0) return true;
          const inset = keyboardInset();
          if (!inset) return false;
          const limit = window.innerHeight - inset - 72;
          const { bottom } = view.coordsAtPos(view.state.selection.head);
          if (bottom <= limit) return false;
          window.scrollBy(0, bottom - limit);
          return true;
        },
        attributes: {
          class: 'wysiwyg',
          spellcheck: 'true',
          'aria-label': t('Note text'),
          'aria-description': t('Tab indents. To leave the text, press Escape, then Tab.'),
          'aria-multiline': 'true',
          role: 'textbox',
        },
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
      onTransaction: ({ editor: e }) => tellHistory(e.state),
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
    (md, { now = false, own = false } = {}) => {
      if (!editor || editor.isDestroyed) return;
      if (!bridgeRef.current || bridgeRef.current.schema !== editor.schema) bridgeRef.current = new MarkdownBridge({ schema: editor.schema });
      const bridge = bridgeRef.current;
      const { view } = editor;
      const fresh = loadedInto.current !== editor || last.current == null;
      if (!fresh) {
        pending.current = md;
        if (view.composing && !now) {
          flushPending();
          return;
        }
        readKeys(view);
        md = pending.current; // with the key just pressed, if there was one (see onUpdate)
      }
      const { state } = editor;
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
      const tr = outsideChange(state, bridge, before, md, view.hasFocus(), own);
      if (!tr) return;
      view.dispatch(tr);
      bridge.adopt(editor.state.doc);
      // When all there is now is a closed block (a list that shows as Markdown since someone put a heading in it), that is
      // selected, and the next letter typed here would take its place: go on below it.
      const { selection, tr: next } = editor.state;
      if (view.hasFocus() && state.selection instanceof TextSelection && selection instanceof NodeSelection) view.dispatch(leaveSelected(next, view).setMeta('addToHistory', false));
    },
    [editor],
  );
  useLayoutEffect(() => {
    applyRef.current = apply;
  }, [apply]);

  useEffect(() => {
    // TipTap can replace the editor instance (options changing); a new instance needs the text again.
    if (!editor || (value === last.current && loadedInto.current === editor && pending.current == null)) return;
    if (loadedInto.current === editor) {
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
    readKeys(editor.view);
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
    readKeys(editor.view);
    const bridge = bridgeRef.current;
    const doc = editor.state.doc;
    const f = flash ? { from: bridge.offsetToPos(doc, flash.start), to: bridge.offsetToPos(doc, flash.end), key: flash.key } : null;
    editor.view.dispatch(editor.state.tr.setMeta(overlaysKey, { flash: f }).setMeta('addToHistory', false));
  }, [editor, flash]);

  // Text from outside (a sync, someone else, a restored version) goes in through this call, not through `value`:
  // that prop also brings back our own typing, rendered late, and can't tell the two apart when they are equal.
  // now: also in the middle of a word (the Undo button was pressed). own: a step for undo, see outsideChange.
  const setMarkdown = useCallback((md, how) => {
    const late = sent.current.filter((s) => s !== md);
    applyRef.current?.(md, how);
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
        {!readOnly && <RawDialog editor={editor} bridge={bridgeRef} />}
      </NoteViewContext.Provider>
    ),
    [context, sx, editor, readOnly],
  );
  return body;
});

export default WysiwygEditor;

// A key can change the page a moment before ProseMirror hears of it (in Firefox, and when deleting on Android). Drawing
// the document again right then would lose that letter, or stop the whole page with an error. So it is taken in first.
function readKeys(view) {
  view.domObserver.forceFlush();
  view.domObserver.flush();
}

const MARKS = { bold: 'toggleBold', italic: 'toggleItalic', strike: 'toggleStrike', code: 'toggleCode' };
const LISTS = { bulletList: 'toggleBulletList', orderedList: 'toggleOrderedList', taskList: 'toggleTaskList' };
const BLOCKS = {
  ...LISTS,
  blockquote: 'toggleBlockquote',
  codeBlock: 'toggleCodeBlock',
  horizontalRule: 'setHorizontalRule',
};

// EDITOR_API: what the note page uses (the same shape as its Markdown field adapter).
function editorApi(editor, bridgeRef, setMarkdown) {
  const ready = () => editor && !editor.isDestroyed && bridgeRef.current;
  const leaf = (n) => n.type.spec.renderText?.({ node: n }) ?? (n.attrs?.alt || n.attrs?.name || n.attrs?.target || n.attrs?.latex || '');
  // With a card, a picture or a drawing selected, what the page puts in goes after it, not in its place.
  const goPastSelected = () => {
    const { selection, tr } = editor.state;
    if (!(selection instanceof NodeSelection)) return;
    if (!lineAfter(tr, selection.from, editor.view)) tr.setSelection(Selection.near(selection.$to));
    editor.view.dispatch(tr.setMeta('addToHistory', false));
  };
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
    // The caret at the very start of the text (from the title).
    focusStart() {
      if (!ready()) return;
      editor.view.dispatch(noteStart(editor.state.tr, editor.view).setMeta('addToHistory', false).scrollIntoView());
      editor.view.focus();
    },
    // Without taking the focus: a tap on the button doesn't open or close a phone's keyboard.
    undo: () => !!editor?.commands.undo(),
    redo: () => !!editor?.commands.redo(),
    // [start, end] of the selection in the Markdown.
    selection() {
      if (!ready()) return null;
      const { state } = editor;
      const b = bridgeRef.current;
      return [b.posToOffset(state.doc, state.selection.from), b.posToOffset(state.doc, state.selection.to)];
    },
    /** Whether the caret, or where it would be, is on the screen. */
    inSight() {
      const { top, bottom } = editor.view.coordsAtPos(editor.state.selection.head);
      return bottom > 0 && top < window.innerHeight;
    },
    select(start, end = start, { focus = true, scroll = true } = {}) {
      if (!ready()) return;
      const b = bridgeRef.current;
      const doc = editor.state.doc;
      const size = doc.content.size;
      const from = Math.min(b.offsetToPos(doc, start), size);
      const to = Math.min(b.offsetToPos(doc, end), size);
      let tr = goInside(editor.state.tr.setSelection(TextSelection.between(doc.resolve(from), doc.resolve(to))));
      if (scroll) tr = tr.scrollIntoView();
      if (focus) editor.view.focus(); // (first: only a caret in the text is scrolled to)
      editor.view.dispatch(tr);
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
    // The link at the caret: { from, to, href } (editor positions), or null. begin: see linkAt.
    link: (begin) => (ready() ? linkAt(editor.state, begin) : null),
    isActive: (name, attrs) => !!editor && (LISTS[name] ? isListOn(editor.state, name) : editor.isActive(name, attrs)),
    // Whether 'indent' or 'outdent' has something to move: a list item, or a line of code.
    can: (name) => !!editor && !!editor.can()[name]?.(),
    command(name, arg, begin) {
      if (!editor) return false;
      // A table cell holds lines of text: no lists, headings or code blocks in it.
      if ((BLOCKS[name] || name === 'heading') && isInTable(editor.state)) return false;
      const chain = editor.chain().focus();
      if (MARKS[name]) return chain[MARKS[name]]().run();
      if (BLOCKS[name]) return chain[BLOCKS[name]]().run();
      if (name === 'indent' || name === 'outdent') return chain[name]().run();
      // (Level 0: ordinary text.)
      if (name === 'heading') return (arg === 0 ? chain.setParagraph() : chain.toggleHeading({ level: arg || 2 })).run();
      if (name === 'link') {
        const { empty, from, to } = editor.state.selection;
        const link = linkAt(editor.state, begin);
        if (arg && empty && !link) return chain.insertContent({ type: 'text', text: arg.text || arg.href, marks: [{ type: 'link', attrs: { href: arg.href } }] }).scrollIntoView().run();
        if (link) chain.setTextSelection(link);
        // (The caret goes back to where it was: with the link's words still selected, the next letter typed would replace them.)
        return (arg ? chain.setLink({ href: arg.href }) : chain.unsetLink()).setTextSelection({ from, to }).scrollIntoView().run();
      }
      if (name === 'undo') return chain.undo().run();
      if (name === 'redo') return chain.redo().run();
      return false;
    },
    // Markdown in at the caret (an upload, a table). Text that starts with a line break goes in as
    // blocks of its own (a picture on its own line); one paragraph otherwise joins the line. In a table cell only
    // text, pictures and files go in the cell; other blocks go after the table. focus: false leaves the page where it is.
    insertMarkdown(md, { focus = true } = {}) {
      if (!ready()) return;
      const block = md.startsWith('\n');
      const slice = markdownSlice(bridgeRef.current, md.replace(/^\n+|\n+$/g, ''), { block });
      if (!slice) return;
      goPastSelected();
      const inCell = !slice.openStart && tableAt(editor.state);
      const tr = inCell ? insertAtTable(editor.state, slice.content.content) : editor.state.tr.replaceSelection(slice);
      // An upload ends on a card; leave the caret on a fresh line after it so typing carries on. (With text below it, the
      // caret is at the start of that.)
      const { $head } = tr.selection;
      const start = $head.depth ? $head.before(1) : 0;
      const isBelow = start > 0 && Selection.near(tr.doc.resolve(start)).head === $head.pos;
      if (block && !isInTable(tr)) lineAfter(tr, isBelow ? start - 1 : $head.pos, editor.view);
      editor.view.dispatch(focus ? tr.scrollIntoView() : tr);
      if (focus) editor.view.focus();
    },
    // The table the caret is in as Markdown, or null.
    table() {
      const t = ready() && tableAt(editor.state);
      return t ? bridgeRef.current.serializeBlock(t.node) : null;
    },
    // Puts a table (Markdown) over the one the caret is in, else in at the caret, with the caret in its cell.
    saveTable(md) {
      if (!ready()) return;
      goPastSelected();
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
    // Spaces at the caret that are in the Markdown already, but were left out as it was read: no step for undo, and not in
    // the bold before them.
    putSpaces(text) {
      if (!ready()) return;
      const { tr, schema, selection } = editor.state;
      editor.view.dispatch(tr.insert(selection.from, schema.text(text)).setMeta('addToHistory', false));
    },
    // Replaces the `count` characters before the caret with a note link (the [[ picker).
    insertWikiLink(target, count) {
      if (!editor) return;
      const { from } = editor.state.selection;
      const node = editor.schema.nodes.wikiLink.create({ target, alias: null });
      const start = Math.max(from - count, editor.state.selection.$from.start());
      // A "]]" typed after the caret already belongs to the link.
      const after = editor.state.doc.textBetween(from, Math.min(from + 2, editor.state.selection.$from.end()));
      const end = closes(after) ? from + 2 : from;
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
