import { Children, cloneElement, createContext, isValidElement, lazy, Suspense, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { imageSize, isOwnUpload, sized } from '../media';
import Picture from './Picture';
import Attachment, { isAttachment } from './Attachment';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import { DueChip, remarkDue } from './DueChip';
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

// In Markdown a line typed right under a list item, without indenting, continues that item
// ("lazy continuation"). People mean it as a new line, and the card previews show it that way,
// so it becomes its own paragraph after the list. This works on the syntax tree, so source
// positions (used to tick checkboxes) stay correct.
const LIST_LINE = /^\s*([-*+]|\d+[.)])(\s|$)/;
export function remarkLazyLines() {
  return (tree, file) => {
    const src = String(file);
    const starts = [0];
    for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
    const lineText = (l) => src.slice(starts[l - 1], l < starts.length ? starts[l] - 1 : src.length);
    const out = [];
    for (const node of tree.children) {
      if (node.type !== 'list') {
        out.push(node);
        continue;
      }
      let emitted = 0;
      let cur = { ...node, children: [] };
      for (const item of node.children) {
        cur.children.push(item);
        emitted++;
        const para = item.children[item.children.length - 1];
        if (!para || para.type !== 'paragraph' || !para.position) continue;
        let lazy = null;
        for (let l = para.position.start.line + 1; l <= para.position.end.line; l++) {
          const t = lineText(l);
          if (t.trim() && !/^\s/.test(t) && !LIST_LINE.test(t)) {
            lazy = l;
            break;
          }
        }
        if (!lazy) continue;
        const keep = [];
        const move = [];
        for (const c of para.children) {
          if (!c.position || c.position.end.line < lazy) keep.push(c);
          else if (c.position.start.line >= lazy) move.push(c);
          else if (c.type === 'text') {
            let idx = -1;
            for (let i = 0; i < lazy - c.position.start.line; i++) idx = c.value.indexOf('\n', idx + 1);
            if (idx < 0) keep.push(c);
            else {
              keep.push({ ...c, value: c.value.slice(0, idx) });
              move.push({ ...c, value: c.value.slice(idx + 1) });
            }
          } else keep.push(c);
        }
        while (keep.length && keep[keep.length - 1].type === 'break') keep.pop();
        if (!move.length) continue;
        para.children = keep;
        out.push(cur);
        out.push({ type: 'paragraph', children: move, position: { start: { line: lazy, column: 1, offset: starts[lazy - 1] }, end: para.position.end } });
        cur = { ...node, children: [], ...(node.ordered ? { start: (node.start ?? 1) + emitted } : {}) };
      }
      if (cur.children.length) out.push(cur);
    }
    tree.children = out;
  };
}

// Notes can come from other people (shared notes, share links, marketplace templates), so the
// Markdown tree is sanitized before anything renders it. Raw HTML is never parsed; this also strips
// unsafe URLs and attributes. Highlighting and KaTeX run after sanitizing, on clean input.
const MATH = ['math-inline', 'math-display'];
const SCHEMA = {
  ...defaultSchema,
  protocols: { ...defaultSchema.protocols, href: [...defaultSchema.protocols.href, 'wiki', 'due'] },
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, ...MATH]],
    span: [...(defaultSchema.attributes.span || []), ['className', ...MATH]],
    div: [...(defaultSchema.attributes.div || []), ['className', ...MATH]],
  },
};
const KATEX = { trust: false, strict: 'ignore', maxSize: 50, maxExpand: 500, output: 'htmlAndMathml' };

const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;

// True inside a Markdown link, so an image there keeps the link instead of getting its own.
const InLink = createContext(false);
// The note's picture sizes (note.image_sizes), so pictures hold their space before they load.
const Sizes = createContext(null);

export function toggleTask(content, offset) {
  const re = /\[( |x|X)\]/g;
  re.lastIndex = offset;
  const m = re.exec(content);
  if (!m || content.slice(offset, m.index).includes('\n')) return content;
  const next = m[1] === ' ' ? '[x]' : '[ ]';
  return content.slice(0, m.index) + next + content.slice(m.index + 3);
}

// imageWidth: 960 for reading, 320 for small previews. linkImages: tap an uploaded image to open it full size.
function Img({ src, alt, resizeTo, link, ...props }) {
  const inLink = useContext(InLink);
  const size = imageSize(src, useContext(Sizes));
  const img = <Picture key={src} {...props} src={sized(src, resizeTo)} original={src} alt={alt} size={size} maxWidth={isOwnUpload(src) ? resizeTo : Infinity} />;
  if (!link || inLink || !isOwnUpload(src)) return img;
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="image-full" aria-label={alt ? `${alt}, open full size` : 'Open image full size'}>
      {img}
    </a>
  );
}

export default function Markdown({ children, onToggleTask, onWikiLink, wikiExists, imageWidth = 960, linkImages = true, imageSizes = null }) {
  const ex = useExtras(children);
  // The renderers below keep the same identity between renders. If they were new functions every
  // time, React would throw away and rebuild every picture (and diagram) whenever the note
  // re-rendered, e.g. when a menu opens or closes, and pictures would blink while reloading.
  const cb = useRef({});
  cb.current = { onToggleTask, onWikiLink, wikiExists };
  const toggles = !!onToggleTask;
  const components = useMemo(() => {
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
      return <Img {...props} src={src} alt={alt} resizeTo={imageWidth} link={linkImages} />;
    },
    a({ href, children: kids, node: _node, ...props }) {
      if (href?.startsWith('due:')) return <DueChip date={href.slice(4)} />;
      if (href?.startsWith('wiki:')) {
        const t = decodeURIComponent(href.slice(5));
        const exists = cb.current.wikiExists ? cb.current.wikiExists(t) : true;
        return (
          <a
            href="#"
            className={`wiki-link${exists ? '' : ' wiki-missing'}`}
            title={exists ? `Open "${t}"` : `Create "${t}"`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              cb.current.onWikiLink?.(t);
            }}
          >
            {kids}
          </a>
        );
      }
      if (isAttachment(href, props.title)) return <Attachment href={href} title={props.title} compact={imageWidth < 900}>{kids}</Attachment>;
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
          <InLink.Provider value={true}>{kids}</InLink.Provider>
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
  return toggles
    ? {
        ...media,
        li({ node, children: kids, ...props }) {
          const offset = node?.position?.start?.offset;
          const mapped = Children.map(kids, (c) =>
            isValidElement(c) && c.props?.type === 'checkbox' && offset != null
              ? cloneElement(c, {
                  disabled: false,
                  readOnly: false,
                  onChange: () => cb.current.onToggleTask?.(offset),
                  onClick: (e) => e.stopPropagation(),
                  style: { cursor: 'pointer' },
                })
              : c,
          );
          return <li {...props}>{mapped}</li>;
        },
      }
    : media;
  }, [imageWidth, linkImages, toggles]);
  return (
    <Box
      className="markdown"
      sx={(t) => ({
        wordBreak: 'break-word',
        lineHeight: 1.65,
        '& .pic': { borderRadius: '8px', my: 1 },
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
      <Sizes.Provider value={imageSizes}>
      <ReactMarkdown
        remarkPlugins={ex ? [remarkGfm, ex.remarkMath, remarkLazyLines, remarkBreaks, remarkDue] : [remarkGfm, remarkLazyLines, remarkBreaks, remarkDue]}
        rehypePlugins={
          ex
            ? [[rehypeSanitize, SCHEMA], [ex.rehypeHighlight, { detect: true, ignoreMissing: true, plainText: ['mermaid'] }], [ex.rehypeKatex, KATEX]]
            : [[rehypeSanitize, SCHEMA]]
        }
        skipHtml
        urlTransform={(url) => (url.startsWith('wiki:') || /^due:\d{4}-\d{2}-\d{2}$/.test(url) ? url : defaultUrlTransform(url))}
        components={components}
      >
        {preprocessWiki(children)}
      </ReactMarkdown>
      </Sizes.Provider>
    </Box>
  );
}
