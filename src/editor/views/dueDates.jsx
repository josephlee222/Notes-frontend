import { useRef } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { DueChip } from '../../components/DueChip';
import { useNoteView } from './context';
import { t } from '../../i18n';

// 📅 2026-12-24: the date chip; tap it to pick another date.
export function DueDateView({ node, updateAttributes, editor }) {
  const { readOnly } = useNoteView();
  const input = useRef(null);
  const { date, raw } = node.attrs;
  const editable = !readOnly && editor.isEditable;
  const open = () => {
    const el = input.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };
  return (
    <NodeViewWrapper as="span" className="due-node" data-own-events="" onClick={editable ? open : undefined} style={{ position: 'relative', cursor: editable ? 'pointer' : undefined }}>
      <DueChip date={date} />
      {editable && (
        <input
          ref={input}
          type="date"
          tabIndex={-1}
          aria-label={t('Due date')}
          value={date}
          onChange={(e) => {
            const d = e.target.value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
            updateAttributes({ date: d, raw: raw ? raw.replace(/\d{4}-\d{2}-\d{2}$/, d) : null });
          }}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, pointerEvents: 'none', border: 0, padding: 0 }}
        />
      )}
    </NodeViewWrapper>
  );
}
