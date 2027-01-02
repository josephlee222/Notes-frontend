import { Children, cloneElement, createContext, createElement, isValidElement, Suspense, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { imageSize, isOwnUpload, sized } from '../media';
import Picture from './Picture';
import Attachment from './Attachment';
import { isAttachment } from './attachments';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import { GFM } from '../markdown/gfm';
import remarkBreaks from 'remark-breaks';
import { DueChip } from './DueChip';
import { remarkDue } from '../markdown/remarkDue';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { Box } from '@mui/material';
import { remarkLazyLines } from '../markdown/lazyLines';
import { preprocessWiki } from '../markdown/text';
import { useLatest } from '../useLatest';
import { useShell } from './shell';
import { boxAfterNumber, boxLook, boxPlace, listLook, textAfterNumber, tickedLook } from '../markdown/listLook';
import { leading, NOTE_FONT } from '../noteText';
import { headingLook } from '../markdown/headingLook';
import { useWideMath, wideMathSx } from '../markdown/wideMath';
import { useContentModules } from '../modules/content';
import { useCodeRenderers, useModuleBlock } from '../modules/custom/useModuleBlocks';
import { remarkBrTags } from '../markdown/brTags';
import { rehypeBoxNames } from '../markdown/boxNames';
import { lazyPart } from '../lazyPart';
import { BlockBoundary } from './ErrorBoundary';
import { t } from '../i18n';

const Mermaid = lazyPart(() => import('../modules/diagrams/Mermaid'));

// Plugins loaded the first time a note needs them: highlighting for code blocks, and KaTeX for formulas
// (the Maths module's own download, so never while Maths is off: formulas then stay as typed).
const EXTRAS = {
  code: { test: /```/, load: () => import('./markdownExtras') },
  math: { test: /\$|\\\(|\\\[/, load: () => import('../modules/math/render') },
};
const loaded = {};
const loading = {};
function useExtras(md, math) {
  const [, force] = useState(0);
  const wantCode = EXTRAS.code.test.test(md || '');
  const wantMath = math && EXTRAS.math.test.test(md || '');
  useEffect(() => {
    for (const [k, want] of [['code', wantCode], ['math', wantMath]]) {
      if (!want || loaded[k]) continue;
      loading[k] ||= EXTRAS[k].load().then(
        (m) => (loaded[k] = m.default),
        () => delete loading[k], // no connection: as plain code, and fetched again with the next note
      );
      loading[k].then(() => force((x) => x + 1));
    }
  }, [wantCode, wantMath]);
  return { code: wantCode ? loaded.code || null : null, math: wantMath ? loaded.math || null : null };
}


// Notes can come from other people (shared notes, share links, marketplace templates), so the
// Markdown tree is sanitized before anything renders it. Raw HTML is never parsed; this also strips
// unsafe URLs and attributes. Highlighting and KaTeX run after sanitizing, on clean input.
const MATH = ['math-inline', 'math-display'];
const SCHEMA = {
  ...defaultSchema,
  protocols: { ...defaultSchema.protocols, href: [...defaultSchema.protocols.href, 'tel', 'wiki', 'due'] },
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, ...MATH]],
    span: [...(defaultSchema.attributes.span || []), ['className', ...MATH]],
    div: [...(defaultSchema.attributes.div || []), ['className', ...MATH]],
  },
};
const KATEX = { trust: false, strict: 'ignore', maxSize: 50, maxExpand: 500, output: 'htmlAndMathml' };

const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;

// A file or recording whose module is off: an ordinary link to it, so nothing in the note is hidden.
function PlainLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

// True inside a Markdown link, so an image there keeps the link instead of getting its own.
const InLink = createContext(false);
// The note's picture sizes (note.image_sizes), so pictures hold their space before they load.
const Sizes = createContext(null);
// Whether a [[wiki link]] target exists (missing ones look different). Context, not a ref, so links
// re-render when the answer changes.
const WikiExists = createContext(null);

function WikiLink({ title, onOpen, children }) {
  const wikiExists = useContext(WikiExists);
  const exists = wikiExists ? wikiExists(title) : true;
  return (
    <a
      href="#"
      className={`wiki-link${exists ? '' : ' wiki-missing'}`}
      title={exists ? t('Open “{title}”', { title }) : t('Create “{title}”', { title })}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onOpen(title);
      }}
    >
      {children}
    </a>
  );
}

// imageWidth: 960 for reading, 320 for small previews. linkImages: a tap on a picture opens it over the whole screen. (It
// stays a link to the picture, for a new tab.)
function Img({ src, alt, resizeTo, link, ...props }) {
  const inLink = useContext(InLink);
  const { openPicture } = useShell();
  const size = imageSize(src, useContext(Sizes));
  const img = <Picture key={src} {...props} src={sized(src, resizeTo)} original={src} alt={alt} size={size} maxWidth={isOwnUpload(src) ? resizeTo : Infinity} />;
  if (!link || inLink || !src) return img;
  const open = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openPicture(e.currentTarget);
  };
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="image-full" onPointerDown={() => openPicture()} onClick={open} aria-label={alt ? t('{name}, open full size', { name: alt }) : t('Open image full size')}>
      {img}
    </a>
  );
}

const languageOf = (cls) => (Array.isArray(cls) ? cls.find((c) => /^language-./.test(c))?.slice(9).toLowerCase() : null);
// The text of a code block, whatever the highlighter made of it.
const hastText = (n) => (n?.type === 'text' ? n.value : (n?.children || []).map(hastText).join(''));

// A fenced block in a language one of the person's own modules draws (whoever wrote the note).
function DrawnBlock({ renderer, code, children }) {
  const Block = useModuleBlock(true);
  const [open, setOpen] = useState(false);
  if (!Block) return children;
  return (
    <BlockBoundary resetKey={code} plain={children}>
      {createElement(Block, { renderer, code, open, onOpen: setOpen }, children)}
    </BlockBoundary>
  );
}

// moduleBlocks: let custom modules draw their code blocks (small previews never do). pictures: false shows only what is said about them,
// where nothing may be fetched for a text.
export default function Markdown({ children, onToggleTask, onWikiLink, wikiExists, imageWidth = 960, pictures = true, linkImages = true, imageSizes = null, moduleBlocks = imageWidth >= 900 }) {
  const on = useContentModules();
  const drawn = useCodeRenderers();
  const ex = useExtras(children, on.math);
  const rootRef = useRef(null);
  useWideMath(rootRef, !!ex.math && typeof children === 'string' && children.includes('$'));
  // The renderers below keep the same identity between renders. If they were new functions every
  // time, React would throw away and rebuild every picture (and diagram) whenever the note
  // re-rendered, e.g. when a menu opens or closes, and pictures would blink while reloading.
  const cb = useLatest({ onToggleTask, onWikiLink });
  const toggles = !!onToggleTask;
  const links = !!onWikiLink;
  const components = useMemo(() => {
  const media = {
    img({ src, alt, node: _node, ...props }) {
      if (!pictures) return alt;
      if (AUDIO_RE.test(src || '')) {
        const label = (alt || t('Voice note')).replace(/^🎤\s*/, '🎤 ');
        if (!on.media) return <PlainLink href={src}>{label}</PlainLink>;
        return (
          <span className="voice-note">
            <span className="voice-label">{label}</span>
            <audio src={src} controls preload="metadata" />
          </span>
        );
      }
      return <Img {...props} src={src} alt={alt} resizeTo={imageWidth} link={linkImages} />;
    },
    a({ href, children: kids, node, ...props }) {
      if (href?.startsWith('due:')) return <DueChip date={href.slice(4)} />;
      if (href?.startsWith('wiki:')) {
        // Where a link can't open its note (the trash, History, a public link), its words are plain text.
        if (!links) return <span>{kids}</span>;
        return (
          <WikiLink title={decodeURIComponent(href.slice(5))} onOpen={(t) => cb.current.onWikiLink?.(t)}>
            {kids}
          </WikiLink>
        );
      }
      if (on.attachments && isAttachment(href, props.title)) return <Attachment href={href} title={props.title} compact={imageWidth < 900}>{hastText(node)}</Attachment>;
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
          <InLink.Provider value={true}>{kids}</InLink.Provider>
        </a>
      );
    },
    code({ className, children: kids, node: _node, ...props }) {
      if (on.diagrams && /language-mermaid/.test(className || '')) {
        return (
          <BlockBoundary resetKey={String(kids)} plain={<pre>{kids}</pre>}>
            <Suspense fallback={null}>
              <Mermaid code={String(kids).trim()} />
            </Suspense>
          </BlockBoundary>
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
      if (on.diagrams && Array.isArray(cls) && cls.includes('language-mermaid')) return <>{kids}</>;
      const renderer = moduleBlocks && drawn[languageOf(cls)];
      const pre = <pre {...props}>{kids}</pre>;
      if (!renderer) return pre;
      return (
        <DrawnBlock renderer={renderer} code={hastText(c).replace(/\n$/, '')}>
          {pre}
        </DrawnBlock>
      );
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
  }, [imageWidth, pictures, linkImages, toggles, links, cb, on, drawn, moduleBlocks]);
  return (
    <Box
      ref={rootRef}
      className="markdown"
      sx={(t) => ({
        ...wideMathSx,
        wordBreak: 'break-word',
        fontFamily: NOTE_FONT,
        lineHeight: leading(1.65),
        '& .pic': { borderRadius: '8px', my: 1 },
        '& a': { color: t.palette.primary.dark },
        '& .image-full img': { cursor: 'zoom-in' },
        // (Around the picture: round a line of text with a block in it the ring is drawn in pieces.)
        '& .image-full:focus-visible': { outline: 'none', '& .pic': { outline: '2px solid var(--focus)', outlineOffset: '2px' } },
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
        '& h1, & h2, & h3': { lineHeight: 1.25 },
        ...headingLook,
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
        ...listLook,
        '& li.task-list-item': { position: 'relative' },
        '& ul > li.task-list-item': { listStyle: 'none' },
        '& li.task-list-item input': { ...boxLook(t), ...boxPlace },
        '& ol > li.task-list-item': textAfterNumber,
        '& ol > li.task-list-item input': boxAfterNumber,
        '& li.task-list-item:has(> input:checked), & li.task-list-item > p:has(> input:checked)': tickedLook,
        '& li.task-list-item::marker': { color: 'text.primary' },
        // (What is struck through is so with all blocks in it, but for this kind.)
        '& li.task-list-item > :is(ul, ol, pre, blockquote, table)': { display: 'inline-block', width: '100%', verticalAlign: 'top', color: 'text.primary' },
      })}
    >
      <Sizes.Provider value={imageSizes}>
      <WikiExists.Provider value={wikiExists || null}>
      <ReactMarkdown
        remarkPlugins={[...GFM, ...(ex.math ? [ex.math.remarkMath] : []), remarkLazyLines, remarkBreaks, remarkBrTags, remarkDue]}
        rehypePlugins={[
          [rehypeSanitize, SCHEMA],
          rehypeBoxNames,
          ...(ex.code ? [[ex.code.rehypeHighlight, { detect: true, ignoreMissing: true, plainText: on.diagrams ? ['mermaid'] : [] }]] : []),
          ...(ex.math ? [[ex.math.rehypeKatex, KATEX]] : []),
        ]}
        skipHtml
        urlTransform={(url) => (/^(?:wiki|tel):/.test(url) || /^due:\d{4}-\d{2}-\d{2}$/.test(url) ? url : defaultUrlTransform(url))}
        components={components}
      >
        {preprocessWiki(children)}
      </ReactMarkdown>
      </WikiExists.Provider>
      </Sizes.Provider>
    </Box>
  );
}
