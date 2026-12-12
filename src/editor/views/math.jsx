import { useEffect, useState } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { Box } from '@mui/material';
import SourceDialog from './SourceDialog';
import { useNoteView } from './context';

// $x$ and $$x$$, drawn with KaTeX (loaded on first use, the same chunk as the reading view's). Tap to
// edit the source.
let katex = null;
let loading = null;
const loadKatex = () => (loading ||= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => (katex = m.default || m)));
const OPTS = { trust: false, strict: 'ignore', maxSize: 50, maxExpand: 500, output: 'htmlAndMathml', throwOnError: false };

function useKatex() {
  const [k, setK] = useState(katex);
  useEffect(() => {
    if (!k) loadKatex().then(setK);
  }, [k]);
  return k;
}

function Rendered({ latex, block }) {
  const k = useKatex();
  if (!k) return <span className={block ? 'md-math-block' : 'md-math'}>{latex}</span>;
  let html;
  try {
    html = k.renderToString(latex || '\\square', { ...OPTS, displayMode: block });
  } catch {
    return <span className="md-math-error">{latex}</span>;
  }
  return <Box component="span" sx={{ display: block ? 'block' : 'inline' }} dangerouslySetInnerHTML={{ __html: html }} />;
}

function MathView({ node, updateAttributes, selected, editor, block }) {
  const { readOnly } = useNoteView();
  const [editing, setEditing] = useState(false);
  const editable = !readOnly && editor.isEditable;
  const latex = node.attrs.latex;
  return (
    <NodeViewWrapper
      as={block ? 'div' : 'span'}
      className={`math-node${block ? ' math-node--block' : ''}${selected ? ' is-selected' : ''}`}
      onClick={editable ? () => setEditing(true) : undefined}
      role={editable ? 'button' : undefined}
      aria-label={editable ? `Maths: ${latex}. Edit` : undefined}
    >
      <Rendered latex={latex} block={block} />
      {editable && (
        <SourceDialog
          open={editing}
          title={block ? 'Edit maths block' : 'Edit maths'}
          label="LaTeX"
          value={latex}
          onClose={() => setEditing(false)}
          onSave={(v) => {
            setEditing(false);
            const next = block ? v.trim() : v.replace(/\n/g, ' ').trim();
            if (!next) editor.chain().focus().deleteSelection().run();
            else updateAttributes({ latex: next });
          }}
          preview={(v) => (
            <Box sx={{ mt: 2, textAlign: 'center', overflowX: 'auto' }}>
              <Rendered latex={v} block />
            </Box>
          )}
        />
      )}
    </NodeViewWrapper>
  );
}

export const MathInlineView = (props) => <MathView {...props} block={false} />;
export const MathBlockView = (props) => <MathView {...props} block />;
