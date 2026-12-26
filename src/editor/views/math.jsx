import { useEffect, useState } from 'react';
import { NodeSelection } from '@tiptap/pm/state';
import { NodeViewWrapper } from '@tiptap/react';
import { Box } from '@mui/material';
import SourceDialog from './SourceDialog';
import { closeWindow } from './closeWindow';
import { useNoteView } from './context';
import { leaveSelected } from '../plugins/closedBlocks';
import { loadKatex, loadedKatex } from '../../modules/math/katex';
import { useContentModules } from '../../modules/content';
import { t } from '../../i18n';

// $x$ and $$x$$, drawn with KaTeX (loaded on first use, the same chunk as the reading view's). Tap to
// edit the source. With Maths turned off they show as typed, and KaTeX isn't loaded.
const OPTS = { trust: false, strict: 'ignore', maxSize: 50, maxExpand: 500, output: 'htmlAndMathml', throwOnError: false };

function useKatex() {
  const [k, setK] = useState(loadedKatex);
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

function Source({ latex, block }) {
  return block ? <span className="math-source math-source--block">{`$$\n${latex}\n$$`}</span> : <span className="math-source">{`$${latex}$`}</span>;
}

function MathView({ node, getPos, updateAttributes, deleteNode, selected, editor, block }) {
  const { readOnly } = useNoteView();
  const { math } = useContentModules();
  const [editing, setEditing] = useState(false);
  const editable = !readOnly && editor.isEditable;
  const latex = node.attrs.latex;
  const close = () =>
    closeWindow(editor, () => {
      setEditing(false);
      const { doc, tr } = editor.state;
      editor.view.dispatch(leaveSelected(tr.setSelection(NodeSelection.create(doc, getPos())), editor.view));
    });
  return (
    <NodeViewWrapper
      as={block ? 'div' : 'span'}
      className={`math-node${block ? ' math-node--block' : ''}${selected ? ' is-selected' : ''}`}
      // Taps on the formula only: React also sends taps in the dialog this way, though it isn't in here on the page.
      onClick={editable ? (e) => e.currentTarget.contains(e.target) && setEditing(true) : undefined}
      role={editable ? 'button' : undefined}
      aria-label={editable ? t('Maths: {latex}. Edit', { latex }) : undefined}
    >
      {math ? <Rendered latex={latex} block={block} /> : <Source latex={latex} block={block} />}
      {editable && (
        <SourceDialog
          open={editing}
          title={block ? t('Edit maths block') : t('Edit maths')}
          label="LaTeX"
          value={latex}
          onClose={close}
          onSave={(v) => {
            const next = block ? v.trim() : v.replace(/\n/g, ' ').trim();
            if (next) {
              close();
              updateAttributes({ latex: next });
            } else {
              setEditing(false);
              deleteNode();
              editor.commands.focus();
            }
          }}
          preview={math ? (v) => (
            <Box sx={{ mt: 2, textAlign: 'center', overflowX: 'auto' }}>
              <Rendered latex={v} block />
            </Box>
          ) : undefined}
        />
      )}
    </NodeViewWrapper>
  );
}

export const MathInlineView = (props) => <MathView {...props} block={false} />;
export const MathBlockView = (props) => <MathView {...props} block />;
