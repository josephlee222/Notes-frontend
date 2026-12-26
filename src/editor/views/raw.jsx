import { useState } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import SourceDialog from './SourceDialog';
import { useNoteView } from './context';
import { t } from '../../i18n';

// Markdown the editor has no form for, kept exactly as typed. Tap to edit it as text.
export function RawBlockView({ node, updateAttributes, editor, selected }) {
  const { readOnly } = useNoteView();
  const [editing, setEditing] = useState(false);
  const editable = !readOnly && editor.isEditable;
  return (
    <NodeViewWrapper className={`raw-node${selected ? ' is-selected' : ''}`}>
      <pre className="md-raw" onClick={editable ? () => setEditing(true) : undefined} title={editable ? t('Shown as typed. Tap to edit.') : undefined}>
        {node.attrs.src}
      </pre>
      {editable && (
        <SourceDialog
          open={editing}
          title={t('Edit as Markdown')}
          value={node.attrs.src}
          onClose={() => setEditing(false)}
          onSave={(v) => {
            setEditing(false);
            if (v === node.attrs.src) return;
            updateAttributes({ src: v });
          }}
        />
      )}
    </NodeViewWrapper>
  );
}
