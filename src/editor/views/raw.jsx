import { flushSync } from 'react-dom';
import { NodeViewWrapper, useEditorState } from '@tiptap/react';
import SourceDialog from './SourceDialog';
import { closeWindow } from './closeWindow';
import { useNoteView } from './context';
import { closeRaw, openedRaw, saveRaw } from '../plugins/rawEdit';
import { t } from '../../i18n';

// Markdown the editor has no form for, kept exactly as typed. A tap opens it as text (plugins/rawEdit.js).
export function RawBlockView({ node, editor, selected }) {
  const { readOnly } = useNoteView();
  return (
    <NodeViewWrapper className={`raw-node${selected ? ' is-selected' : ''}`}>
      <pre className="md-raw" title={readOnly || !editor.isEditable ? undefined : t('Markdown source. Tap to edit.')}>
        {node.attrs.src}
      </pre>
    </NodeViewWrapper>
  );
}

/**
 * The window for it, one for the whole editor. (In the view of the raw block it would close, with what was typed in it,
 * when someone else changes that block in a live note.)
 */
export function RawDialog({ editor, bridge }) {
  const src = useEditorState({ editor, selector: ({ editor: e }) => (e && openedRaw(e.state)?.src) ?? null });
  return (
    <SourceDialog
      open={src !== null}
      title={t('Edit as Markdown')}
      value={src ?? ''}
      onClose={() => closeWindow(editor, () => editor.view.dispatch(closeRaw(editor.state.tr, editor.view)))}
      onSave={(draft) => {
        const tr = saveRaw(editor.state, bridge.current, draft) || editor.state.tr;
        // The window gives the focus back to where it was, then the text gets it, with the caret in its new place.
        flushSync(() => editor.view.dispatch(closeRaw(tr, editor.view)));
        editor.view.focus();
      }}
    />
  );
}
