import { createElement, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { Box, Button } from '@mui/material';
import { useContentModules } from '../../modules/content';
import { useCodeRenderers, useModuleBlock } from '../../modules/custom/useModuleBlocks';
import { BlockBoundary } from '../../components/ErrorBoundary';
import { lazyPart } from '../../lazyPart';
import { useNoteView } from './context';
import { placeOf, setCode } from '../codeText';
import { goInside, leaveBlock } from '../plugins/closedBlocks';
import { t } from '../../i18n';

const Mermaid = lazyPart(() => import('../../modules/diagrams/Mermaid'));

// Fenced code: the text stays editable in place, with the language shown in the corner. Mermaid
// blocks show the diagram, with a button to edit its source (just the code while Diagrams is off).
// Blocks in a language one of the person's modules draws show the module's drawing.
//
// While a drawing shows, its source is folded away (data-folded="1", here and in ModuleBlock) and the caret stays out of
// it: see plugins/closedBlocks.js. When the caret does go in, the source opens.
export function CodeBlockView(props) {
  const { editor, getPos } = props;
  const lang = (props.node.attrs.language || '').toLowerCase();
  const renderer = useCodeRenderers()[lang];
  const Block = useModuleBlock(!!renderer);
  const { diagrams } = useContentModules();
  if (renderer && Block) return createElement(DrawnBlockView, { ...props, renderer, Block });
  if (diagrams && lang === 'mermaid') return <DiagramBlockView {...props} />;
  return (
    <NodeViewWrapper className="code-node">
      {lang && (
        <Box contentEditable={false} className="code-lang" data-own-events="">
          {props.node.attrs.language}
        </Box>
      )}
      <Code editor={editor} getPos={getPos} />
    </NodeViewWrapper>
  );
}

function caretInside(editor, getPos) {
  const pos = getPos();
  const at = typeof pos === 'number' ? editor.state.doc.nodeAt(pos) : null;
  const { from, to } = editor.state.selection;
  return !!at && editor.isEditable && from > pos && to < pos + at.nodeSize;
}

// The code itself. When it is put on the page again (its module has loaded), the browser loses the caret in it: that
// goes back to where it was before the editor asks.
function Code({ editor, getPos, hidden = false }) {
  useLayoutEffect(() => {
    if (editor.view.hasFocus() && caretInside(editor, getPos)) editor.view.focus();
  }, [editor, getPos]);
  return (
    <pre style={hidden ? { display: 'none' } : undefined}>
      <NodeViewContent as="code" />
    </pre>
  );
}

/** Whether the caret is in this block's code: [inside, setInside]. */
function useCaretInside(editor, getPos) {
  const [inside, setInside] = useState(false);
  useEffect(() => {
    const check = () => setInside(caretInside(editor, getPos));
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
  return [inside, setInside];
}

// Puts the caret at the end of a drawing's code, which opens for it.
function enterCode(editor, pos) {
  const { tr, doc } = editor.state;
  editor.view.dispatch(goInside(tr.setSelection(TextSelection.create(doc, pos + 1 + doc.nodeAt(pos).content.size))));
  editor.commands.focus(null, { scrollIntoView: false });
}

function DiagramBlockView({ node, editor, getPos, selected }) {
  const [inside, setInside] = useCaretInside(editor, getPos);
  const [editing, setEditing] = useState(!node.textContent.trim());
  const open = editing || inside;
  const toggle = () => {
    setEditing(!open);
    setInside(!open);
    if (open) leaveBlock(editor, getPos());
    else enterCode(editor, getPos());
  };
  return (
    <NodeViewWrapper className={`code-node code-node--diagram${selected ? ' is-selected' : ''}`}>
      {!open && (
        <Box contentEditable={false} data-folded="1" sx={{ position: 'relative' }}>
          <BlockBoundary resetKey={node} plain={<pre>{node.textContent}</pre>}>
            <Suspense fallback={null}>
              <Mermaid code={node.textContent.trim()} />
            </Suspense>
          </BlockBoundary>
        </Box>
      )}
      <Box contentEditable={false} className="code-lang" data-own-events="">
        {editor.isEditable ? (
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={toggle} sx={{ minWidth: 0, py: 0, fontSize: '0.75rem' }}>
            {open ? t('Show diagram') : t('Edit diagram')}
          </Button>
        ) : (
          node.attrs.language
        )}
      </Box>
      <Code editor={editor} getPos={getPos} hidden={!open} />
    </NodeViewWrapper>
  );
}

// The code shows, with the drawing under it, while the caret is in it: the Edit button puts it there, and so do Tasks
// links. It folds away when the caret leaves or with Done.
function DrawnBlockView({ node, editor, getPos, renderer, Block, selected }) {
  const code = node.textContent;
  const [inside, setInside] = useCaretInside(editor, getPos);
  const [peek, setPeek] = useState(false); // a note that can't be edited: just show the code
  const onOpen = (open) => {
    if (!editor.isEditable) return setPeek(open);
    setInside(open);
    if (open) return enterCode(editor, getPos());
    leaveBlock(editor, getPos());
    editor.commands.blur();
    return undefined;
  };
  const { takesText = () => true } = useNoteView();
  const onChange = editor.isEditable
    ? (next, was) => {
        if (!takesText()) throw Object.assign(new Error('The note is closed'), { code: 'read_only' });
        setCode(editor, getPos() ?? placeOf(editor, node), next, was);
      }
    : undefined;
  const plain = <Code editor={editor} getPos={getPos} />;
  return (
    <NodeViewWrapper className={`code-node code-node--module${selected ? ' is-selected' : ''}`}>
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
