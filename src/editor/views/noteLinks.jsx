import { NodeViewWrapper } from '@tiptap/react';
import { useNoteView } from './context';

// [[Note title]]: tap to open the note (or create it, when no note has that title yet).
export function WikiLinkView({ node, selected }) {
  const { openWiki, wikiExists } = useNoteView();
  const { target, alias } = node.attrs;
  const exists = wikiExists ? wikiExists(target) : true;
  return (
    <NodeViewWrapper
      as="span"
      className={`md-wiki${exists ? '' : ' wiki-missing'}${selected ? ' ProseMirror-selectednode' : ''}`}
      role="link"
      title={exists ? `Open "${target}"` : `Create "${target}"`}
      data-own-events=""
      onClick={(e) => {
        e.preventDefault();
        openWiki?.(target);
      }}
    >
      {alias || target}
    </NodeViewWrapper>
  );
}
