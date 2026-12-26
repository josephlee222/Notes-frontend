import { NodeViewWrapper } from '@tiptap/react';
import { useNoteView } from './context';
import { t } from '../../i18n';

// [[Note title]]: tap to open the note (or create it, when no note has that title yet).
export function WikiLinkView({ node, selected, editor }) {
  const { openWiki, wikiExists } = useNoteView();
  // In a read-only note the link can be reached with Tab like any other link.
  const keyboard = !editor.isEditable;
  const { target, alias } = node.attrs;
  const exists = wikiExists ? wikiExists(target) : true;
  return (
    <NodeViewWrapper
      as="span"
      className={`md-wiki${exists ? '' : ' wiki-missing'}${selected ? ' ProseMirror-selectednode' : ''}`}
      role="link"
      title={exists ? t('Open "{title}"', { title: target }) : t('Create "{title}"', { title: target })}
      data-own-events=""
      tabIndex={keyboard ? 0 : undefined}
      onClick={(e) => {
        e.preventDefault();
        openWiki?.(target);
      }}
      onKeyDown={keyboard ? (e) => e.key === 'Enter' && openWiki?.(target) : undefined}
    >
      {alias || target}
    </NodeViewWrapper>
  );
}
