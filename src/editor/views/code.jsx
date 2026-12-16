import { lazy, Suspense, useState } from 'react';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import { Box, Button } from '@mui/material';
import { useContentModules } from '../../modules/content';

const Mermaid = lazy(() => import('../../modules/diagrams/Mermaid'));

// Fenced code: the text stays editable in place, with the language shown in the corner. Mermaid
// blocks show the diagram, with a button to edit its source (just the code while Diagrams is off).
export function CodeBlockView({ node, editor }) {
  const { diagrams } = useContentModules();
  const lang = node.attrs.language || '';
  const mermaid = diagrams && lang.toLowerCase() === 'mermaid';
  const [editing, setEditing] = useState(!node.textContent.trim());
  const showSource = !mermaid || editing;
  return (
    <NodeViewWrapper className={`code-node${mermaid ? ' code-node--diagram' : ''}`}>
      {mermaid && !editing && (
        <Box contentEditable={false} sx={{ position: 'relative' }}>
          <Suspense fallback={null}>
            <Mermaid code={node.textContent.trim()} />
          </Suspense>
        </Box>
      )}
      {(lang || mermaid) && (
        <Box contentEditable={false} className="code-lang" data-own-events="">
          {mermaid && editor.isEditable ? (
            <Button size="small" onClick={() => setEditing((e) => !e)} sx={{ minWidth: 0, py: 0, fontSize: 12 }}>
              {editing ? 'Show diagram' : 'Edit diagram'}
            </Button>
          ) : (
            lang
          )}
        </Box>
      )}
      <pre style={showSource ? undefined : { display: 'none' }}>
        <NodeViewContent as="code" />
      </pre>
    </NodeViewWrapper>
  );
}
