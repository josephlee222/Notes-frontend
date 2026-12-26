import { createElement, Suspense, useEffect, useState } from 'react';
import { closeHistory } from '@tiptap/pm/history';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import { Box, Button } from '@mui/material';
import { useContentModules } from '../../modules/content';
import { useCodeRenderers, useModuleBlock } from '../../modules/custom/useModuleBlocks';
import { BlockBoundary } from '../../components/ErrorBoundary';
import { lazyPart } from '../../lazyPart';
import { edits } from '../../merge';
import { t } from '../../i18n';

const Mermaid = lazyPart(() => import('../../modules/diagrams/Mermaid'));

// Fenced code: the text stays editable in place, with the language shown in the corner. Mermaid
// blocks show the diagram, with a button to edit its source (just the code while Diagrams is off).
// Blocks in a language one of the person's modules draws show the module's drawing.
export function CodeBlockView(props) {
  const lang = (props.node.attrs.language || '').toLowerCase();
  const renderer = useCodeRenderers()[lang];
  const Block = useModuleBlock(!!renderer);
  if (renderer && Block) return createElement(DrawnBlockView, { ...props, renderer, Block });
  return <PlainBlockView {...props} />;
}

function PlainBlockView({ node, editor }) {
  const { diagrams } = useContentModules();
  const lang = node.attrs.language || '';
  const mermaid = diagrams && lang.toLowerCase() === 'mermaid';
  const [editing, setEditing] = useState(!node.textContent.trim());
  const showSource = !mermaid || editing;
  return (
    <NodeViewWrapper className={`code-node${mermaid ? ' code-node--diagram' : ''}`}>
      {mermaid && !editing && (
        <Box contentEditable={false} sx={{ position: 'relative' }}>
          <BlockBoundary resetKey={node} plain={<pre>{node.textContent}</pre>}>
            <Suspense fallback={null}>
              <Mermaid code={node.textContent.trim()} />
            </Suspense>
          </BlockBoundary>
        </Box>
      )}
      {(lang || mermaid) && (
        <Box contentEditable={false} className="code-lang" data-own-events="">
          {mermaid && editor.isEditable ? (
            <Button size="small" onClick={() => setEditing((e) => !e)} sx={{ minWidth: 0, py: 0, fontSize: 12 }}>
              {editing ? t('Show diagram') : t('Edit diagram')}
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

/** Give the code block at `pos` the text `next`, as one step to undo, touching only what differs, so a caret in the
 *  block and what someone else types in it at the same moment stay put. */
function setCode(editor, pos, next, was) {
  const node = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
  if (!editor.isEditable || !node || node.textContent !== was) throw Object.assign(new Error('The block changed meanwhile'), { code: editor.isEditable ? 'conflict' : 'read_only' });
  const steps = edits(was, next);
  if (!steps.length) return;
  const { tr } = editor.state;
  for (const [from, to, text] of steps) tr.insertText(text, pos + 1 + from, pos + 1 + to);
  editor.view.dispatch(closeHistory(tr));
}

// The code shows, with the drawing under it, while the caret is in it: the Edit button puts it there, and
// so do the arrow keys and Tasks links. It folds away when the caret leaves or with Done.
function DrawnBlockView({ node, editor, getPos, renderer, Block }) {
  const code = node.textContent;
  const [inside, setInside] = useState(false);
  const [peek, setPeek] = useState(false); // a note that can't be edited: just show the code
  useEffect(() => {
    const check = () => {
      const pos = getPos();
      const at = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
      const { from, to } = editor.state.selection;
      setInside(!!at && editor.isEditable && from > pos && to < pos + at.nodeSize);
    };
    // Only once the person is in the editor: a note opens with the caret at its start.
    const moved = () => editor.view.hasFocus() && check();
    editor.on('selectionUpdate', moved);
    editor.on('focus', check);
    if (editor.view.hasFocus()) queueMicrotask(moved);
    return () => {
      editor.off('selectionUpdate', moved);
      editor.off('focus', check);
    };
  }, [editor, getPos]);
  const onOpen = (open) => {
    if (!editor.isEditable) return setPeek(open);
    if (!open) {
      setInside(false);
      editor.commands.blur();
      return undefined;
    }
    setInside(true);
    editor.commands.focus(getPos() + 1 + node.content.size, { scrollIntoView: false });
    return undefined;
  };
  const onChange = editor.isEditable ? (next, was) => setCode(editor, getPos(), next, was) : undefined;
  const plain = (
    <pre>
      <NodeViewContent as="code" />
    </pre>
  );
  return (
    <NodeViewWrapper className="code-node">
      <BlockBoundary resetKey={renderer} plain={plain}>
        {createElement(
          Block,
          { renderer, code, onChange, open: inside || peek || !code.trim(), onOpen: code.trim() ? onOpen : undefined, labels: editor.isEditable ? [t('Edit'), t('Done')] : undefined },
          plain,
        )}
      </BlockBoundary>
    </NodeViewWrapper>
  );
}
