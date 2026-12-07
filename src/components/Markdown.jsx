import { Children, cloneElement, isValidElement, lazy, Suspense, useEffect, useState } from 'react';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { Box } from '@mui/material';

// Flip the "[ ]" / "[x]" marker of the task list item that starts at `offset`.
const Mermaid = lazy(() => import('./Mermaid'));

let extras = null;
let extrasPromise = null;
const needsExtras = (md) => /```|\$|\\\(|\\\[/.test(md || '');
function useExtras(md) {
  const [, force] = useState(0);
  const want = needsExtras(md);
  useEffect(() => {
    if (!want || extras) return;
    extrasPromise ||= import('./markdownExtras').then((m) => (extras = m.default));
    extrasPromise.then(() => force((x) => x + 1));
  }, [want]);
  return want ? extras : null;
}

// [[Title]] or [[Title|shown text]] -> a link the renderer turns into a note link.
const WIKI_RE = /\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;
export function preprocessWiki(md) {
  // leave fenced and inline code alone
  return (md || '')
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) => (i % 2 ? part : part.replace(WIKI_RE, (_, t, alias) => `[${(alias || t).trim()}](wiki:${encodeURIComponent(t.trim())})`)))
    .join('');
}

// Notes can come from other people (shared notes, share links, marketplace templates), so the
// Markdown tree is sanitized before anything renders it. Raw HTML is never parsed; this also strips
// unsafe URLs and attributes. Highlighting and KaTeX run after sanitizing, on clean input.
const MATH = ['math-inline', 'math-display'];
const SCHEMA = {
  ...defaultSchema,
  protocols: { ...defaultSchema.protocols, href: [...defaultSchema.protocols.href, 'wiki'] },
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, ...MATH]],
    span: [...(defaultSchema.attributes.span || []), ['className', ...MATH]],
    div: [...(defaultSchema.attributes.div || []), ['className', ...MATH]],
  },
};
const KATEX = { trust: false, strict: 'ignore', maxSize: 50, maxExpand: 500, output: 'htmlAndMathml' };

const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;

export function toggleTask(content, offset) {
  const re = /\[( |x|X)\]/g;
  re.lastIndex = offset;
  const m = re.exec(content);
  if (!m || content.slice(offset, m.index).includes('\n')) return content;
  const next = m[1] === ' ' ? '[x]' : '[ ]';
  return content.slice(0, m.index) + next + content.slice(m.index + 3);
}

export default function Markdown({ children, onToggleTask, onWikiLink, wikiExists }) {
  const ex = useExtras(children);
  const media = {
    img({ src, alt, node: _node, ...props }) {
      if (AUDIO_RE.test(src || '')) {
        return (
          <span className="voice-note">
            <span className="voice-label">{(alt || 'Voice note').replace(/^🎤\s*/, '🎤 ')}</span>
            <audio src={src} controls preload="metadata" />
          </span>
        );
      }
      return <img src={src} alt={alt} loading="lazy" {...props} />;
    },
    a({ href, children: kids, node: _node, ...props }) {
      if (href?.startsWith('wiki:')) {
        const t = decodeURIComponent(href.slice(5));
        const exists = wikiExists ? wikiExists(t) : true;
        return (
          <a
            href="#"
            className={`wiki-link${exists ? '' : ' wiki-missing'}`}
            title={exists ? `Open "${t}"` : `Create "${t}"`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onWikiLink?.(t);
            }}
          >
            {kids}
          </a>
        );
      }
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
          {kids}
        </a>
      );
    },
    code({ className, children: kids, node: _node, ...props }) {
      if (/language-mermaid/.test(className || '')) {
        return (
          <Suspense fallback={null}>
            <Mermaid code={String(kids).trim()} />
          </Suspense>
        );
      }
      return (
        <code className={className} {...props}>
          {kids}
        </code>
      );
    },
    pre({ children: kids, node, ...props }) {
      const c = node?.children?.[0];
      const cls = c?.properties?.className;
      if (Array.isArray(cls) && cls.includes('language-mermaid')) return <>{kids}</>;
      return <pre {...props}>{kids}</pre>;
    },
  };
  const components = onToggleTask
    ? {
        ...media,
        li({ node, children: kids, ...props }) {
          const offset = node?.position?.start?.offset;
          const mapped = Children.map(kids, (c) =>
            isValidElement(c) && c.props?.type === 'checkbox' && offset != null
              ? cloneElement(c, {
                  disabled: false,
                  readOnly: false,
                  onChange: () => onToggleTask(offset),
                  onClick: (e) => e.stopPropagation(),
                  style: { cursor: 'pointer' },
                })
              : c,
          );
          return <li {...props}>{mapped}</li>;
        },
      }
    : media;
  return (
    <Box
      className="markdown"
      sx={(t) => ({
        wordBreak: 'break-word',
        lineHeight: 1.65,
        '& img': { maxWidth: '100%', borderRadius: '8px', display: 'block', my: 1 },
        '& a': { color: t.palette.primary.dark },
        '& pre': {
          p: 1.5,
          borderRadius: '8px',
          overflowX: 'auto',
          bgcolor: t.palette.mode === 'dark' ? 'grey.900' : 'grey.200',
        },
        '& code': { fontFamily: 'ui-monospace, "Roboto Mono", monospace', fontSize: '0.9em' },
        '& :not(pre) > code': {
          px: 0.5,
          borderRadius: '4px',
          bgcolor: t.palette.mode === 'dark' ? 'grey.800' : 'grey.200',
        },
        '& blockquote': {
          m: 0,
          pl: 2,
          borderLeft: `4px solid ${t.palette.primary.main}`,
          color: 'text.secondary',
        },
        '& table': { borderCollapse: 'collapse', width: '100%', display: 'block', overflowX: 'auto' },
        '& th, & td': { border: `1px solid ${t.palette.divider}`, px: 1, py: 0.5 },
        '& ul.contains-task-list': { listStyle: 'none', pl: 1 },
        '& h1, & h2, & h3': { lineHeight: 1.25 },
        '& a.wiki-link': { color: t.palette.mode === 'dark' ? t.palette.primary.light : t.palette.primary.dark, fontWeight: 500, textDecoration: 'none', borderBottom: '1px solid currentColor' },
        '& a.wiki-missing': { borderBottomStyle: 'dashed', opacity: 0.8 },
        '& .katex-display': { overflowX: 'auto', overflowY: 'hidden', py: 0.5 },
        '& .voice-note': {
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
          my: 1,
          p: 1.5,
          borderRadius: '12px',
          bgcolor: t.palette.mode === 'dark' ? 'grey.800' : 'grey.100',
        },
        '& .voice-note audio': { width: '100%' },
        '& .voice-label': { fontSize: '0.85em', color: t.palette.text.secondary },
        '& li.task-list-item input': {
          width: 18,
          height: 18,
          mr: 1,
          verticalAlign: 'middle',
          accentColor: t.palette.primary.main,
        },
        '& li.task-list-item:has(input:checked)': { color: 'text.secondary', textDecoration: 'line-through' },
      })}
    >
      <ReactMarkdown
        remarkPlugins={ex ? [remarkGfm, ex.remarkMath] : [remarkGfm]}
        rehypePlugins={
          ex
            ? [[rehypeSanitize, SCHEMA], [ex.rehypeHighlight, { detect: true, ignoreMissing: true, plainText: ['mermaid'] }], [ex.rehypeKatex, KATEX]]
            : [[rehypeSanitize, SCHEMA]]
        }
        skipHtml
        urlTransform={(url) => (url.startsWith('wiki:') ? url : defaultUrlTransform(url))}
        components={components}
      >
        {preprocessWiki(children)}
      </ReactMarkdown>
    </Box>
  );
}
