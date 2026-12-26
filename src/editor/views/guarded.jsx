import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import ErrorBoundary from '../../components/ErrorBoundary';
import { plainText } from '../markdown/plainText';

/** A view that shows its node as text when it fails to draw, so the rest of the note stays as it is. */
export function guarded(View, inline) {
  const Text = inline ? 'code' : 'pre';
  return function GuardedView(props) {
    const { node } = props;
    const plain = () => (
      <NodeViewWrapper as={inline ? 'span' : 'div'} className="raw-node">
        {node.isLeaf ? (
          <Text className="md-raw">{plainText(node)}</Text>
        ) : (
          <pre>
            <NodeViewContent as="code" />
          </pre>
        )}
      </NodeViewWrapper>
    );
    return (
      <ErrorBoundary resetKey={node} fallback={plain}>
        <View {...props} />
      </ErrorBoundary>
    );
  };
}
