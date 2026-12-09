import { Fragment } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const INLINE = ['p', 'strong', 'em', 'del', 'code', 'a'];

// One line of Markdown (bold, italics, strikethrough, code, links) without block layout, for task text.
export default function InlineMarkdown({ children }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      allowedElements={INLINE}
      unwrapDisallowed
      skipHtml
      components={{
        p: Fragment,
        code: ({ children: c }) => (
          <code style={{ fontSize: '0.9em', padding: '1px 4px', borderRadius: 4, background: 'rgba(128,128,128,.18)' }}>{c}</code>
        ),
        a: ({ href, children: c }) => (
          <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: 'inherit', textDecorationColor: 'currentColor' }}>
            {c}
          </a>
        ),
      }}
    >
      {String(children || '').replace(/\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g, (_, t, a) => a || t)}
    </ReactMarkdown>
  );
}
