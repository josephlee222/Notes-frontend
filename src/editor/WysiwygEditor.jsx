import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { Box } from '@mui/material';
import { editorExtensions } from './extensions';
import { MarkdownBridge } from './markdown/bridge';
import { editorSx } from './editorStyles';

// The WYSIWYG note editor. Takes and gives Markdown: `value` is the note's text and `onChange` gets
// the new text after each edit. Only blocks that were edited are written out again (see
// markdown/bridge.js), so untouched parts of the note never change.
const WysiwygEditor = forwardRef(function WysiwygEditor({ value, onChange, placeholder = '', readOnly = false, autoFocus = false, sx }, ref) {
  const last = useRef(null);
  const loadedInto = useRef(null); // the editor instance the Markdown was last loaded into
  const bridgeRef = useRef(null);
  const changeRef = useRef(onChange);
  useLayoutEffect(() => {
    changeRef.current = onChange;
  }, [onChange]);
  const extensions = useMemo(() => editorExtensions({ placeholder }), [placeholder]);

  const editor = useEditor(
    {
      extensions,
      editable: !readOnly,
      autofocus: autoFocus ? 'end' : false,
      // The editor draws itself; React doesn't need to re-render on every keystroke.
      shouldRerenderOnTransaction: false,
      immediatelyRender: true,
      editorProps: { attributes: { class: 'wysiwyg', spellcheck: 'true', 'aria-label': 'Note text', 'aria-multiline': 'true' } },
      onUpdate: ({ editor: e, transaction }) => {
        if (transaction.getMeta('fromMarkdown') || loadedInto.current !== e) return;
        const md = bridgeRef.current.toMarkdown(e.state.doc);
        if (md === last.current) return;
        last.current = md;
        changeRef.current?.(md);
      },
    },
    [extensions],
  );

  // Load the Markdown into the editor when it changes from outside (opening a note, someone else's
  // edit), keeping the caret at the same place in the text.
  useEffect(() => {
    // TipTap can replace the editor instance (options changing); a new instance needs the text again.
    if (!editor || (value === last.current && loadedInto.current === editor)) return;
    if (!bridgeRef.current || bridgeRef.current.schema !== editor.schema) bridgeRef.current = new MarkdownBridge({ schema: editor.schema });
    const bridge = bridgeRef.current;
    const { state } = editor;
    const hadText = last.current != null && loadedInto.current === editor;
    const caret = hadText && editor.isFocused ? bridge.posToOffset(state.doc, state.selection.head) : null;
    const doc = bridge.load(value);
    last.current = value;
    const tr = state.tr.replaceWith(0, state.doc.content.size, doc.content).setMeta('fromMarkdown', true).setMeta('addToHistory', false);
    if (caret != null) {
      const pos = bridge.offsetToPos(tr.doc, caret);
      tr.setSelection(state.selection.constructor.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size))));
    }
    loadedInto.current = editor;
    editor.view.dispatch(tr);
    // The editor may have tidied blocks as they went in (tables); they still count as untouched.
    bridge.adopt(editor.state.doc);
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  useImperativeHandle(ref, () => ({ editor, bridge: bridgeRef.current, focus: () => editor?.commands.focus() }), [editor]);

  return (
    <Box sx={[editorSx, ...(Array.isArray(sx) ? sx : [sx])]}>
      <EditorContent editor={editor} />
    </Box>
  );
});

export default WysiwygEditor;
