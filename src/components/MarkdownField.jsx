import { forwardRef, memo } from 'react';
import { Box, GlobalStyles, InputBase } from '@mui/material';
import { alpha } from '@mui/material/styles';
import GrowTextarea from './GrowTextarea';
import { GROW_SX } from './growSx';
import { flashSx } from './flashSx';
import { struck } from '../markdown/listLook';
import { leading, NOTE_FONT, WRITING_SIZE } from '../noteText';

// A plain textarea with a styled copy of its text drawn underneath, so Markdown reads less raw while
// editing. Only colour, stroke and underlines change (never font size or weight), so the two layers stay aligned.
const STROKE = '0.45px currentColor';
// WebKit goes on with a stroke after the text that has one: all text it draws later, on the whole page, gets a line of no
// width in its own colour, which is as wide as a pixel, and looks bold. So that line is one that can't be seen.
const NO_STROKE = { WebkitTextStrokeColor: 'transparent' };

function inline(text, key) {
  const out = [];
  const re = /((?:📅\s*|\bdue:\s*)\d{4}-\d{2}-\d{2}\b|\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\[\[[^\]\n]+\]\]|!?\[[^\]\n]*\]\([^)\n]*\))/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith('📅') || t.startsWith('due:')) {
      out.push(
        <span key={k} className="md-due">
          {t}
        </span>,
      );
    } else if (t.startsWith('**') || t.startsWith('__')) {
      out.push(
        <span key={k}>
          <span className="md-dim">{t.slice(0, 2)}</span>
          <span className="md-strong">{t.slice(2, -2)}</span>
          <span className="md-dim">{t.slice(-2)}</span>
        </span>,
      );
    } else if (t.startsWith('`')) {
      out.push(
        <span key={k} className="md-code">
          {t}
        </span>,
      );
    } else if (t.startsWith('[[')) {
      out.push(
        <span key={k}>
          <span className="md-dim">[[</span>
          <span className="md-link">{t.slice(2, -2)}</span>
          <span className="md-dim">]]</span>
        </span>,
      );
    } else {
      const j = t.indexOf('](');
      const img = t.startsWith('!');
      out.push(
        <span key={k}>
          <span className="md-dim">{t.slice(0, img ? 2 : 1)}</span>
          <span className={img ? 'md-dim' : 'md-link'}>{t.slice(img ? 2 : 1, j)}</span>
          <span className="md-dim">{t.slice(j)}</span>
        </span>,
      );
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// One line of the styled copy. Lines are memoised, so a keystroke re-renders only the line it changed.
const MirrorLine = memo(function MirrorLine({ line, n, fence, nl }) {
  if (/^\s*(```|~~~)/.test(line)) return <span className="md-dim">{line + nl}</span>;
  if (fence) return <span className="md-code-line">{line + nl}</span>;
  let m = /^(#{1,6}\s+)(.*)$/.exec(line);
  if (m)
    return (
      <span>
        <span className="md-hash">{m[1]}</span>
        <span className={`md-heading md-h${Math.min(m[1].trim().length, 3)}`}>{m[2]}</span>
        {nl}
      </span>
    );
  if (/^\s*\|/.test(line)) {
    return (
      <span>
        {line.split(/(\|)/).map((p, i) => (p === '|' || /^[\s:-]+$/.test(p) ? <span key={i} className="md-dim">{p}</span> : p))}
        {nl}
      </span>
    );
  }
  m = /^(\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|\s*>\s?)(.*)$/.exec(line);
  if (m) {
    const done = /\[[xX]\]/.test(m[1]);
    return (
      <span>
        <span className="md-marker">{m[1]}</span>
        <span className={done ? 'md-done' : undefined}>{inline(m[2], n)}</span>
        {nl}
      </span>
    );
  }
  return (
    <span>
      {inline(line, n)}
      {nl}
    </span>
  );
});

const Mirror = memo(function Mirror({ value }) {
  const lines = value.split('\n');
  let fence = false;
  return lines.map((line, n) => {
    const opens = /^\s*(```|~~~)/.test(line);
    const inFence = fence;
    if (opens) fence = !fence;
    return <MirrorLine key={n} line={line} n={n} fence={inFence && !opens} nl={n < lines.length - 1 ? '\n' : ''} />;
  });
});

const MAX_STYLED = 30000;

// The same for the field and what lies over and under it.
const TEXT = { fontSize: WRITING_SIZE, lineHeight: leading(1.6), fontFamily: NOTE_FONT, letterSpacing: 'normal' };

// Other people's cursors and selections in a live note, drawn in a see-through copy of the text so
// they line up with the textarea. One layer per person keeps it simple.
export function CursorLayer({ value, cursor, textSx, pt = '4px' }) {
  const { head, anchor, color, display_name: name } = cursor;
  const a = Math.min(head, anchor, value.length);
  const b = Math.min(Math.max(head, anchor), value.length);
  const caretAt = Math.min(head, value.length);
  const caret = (
    <span key="caret" className="live-caret" style={{ borderColor: color }}>
      <span className="live-name" style={{ background: color }}>
        {name}
      </span>
    </span>
  );
  return (
    <Box
      aria-hidden
      sx={{
        ...textSx,
        position: 'absolute',
        inset: 0,
        pt,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'break-word',
        wordBreak: 'break-word',
        pointerEvents: 'none',
        color: 'transparent',
        WebkitTextFillColor: 'transparent',
        zIndex: 1,
        '& .live-caret': { position: 'relative', borderLeft: '2px solid', ml: '-1px', mr: '-1px' },
        '& .live-name': {
          position: 'absolute',
          bottom: '100%',
          left: -2,
          px: '5px',
          borderRadius: '4px 4px 4px 0',
          fontSize: 11,
          lineHeight: '16px',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          color: '#fff',
          WebkitTextFillColor: '#fff',
          animation: `live-name-fade ${head !== anchor ? '4s' : '5.2s'} ease forwards`,
          animationName: head !== anchor ? 'live-name-sel' : 'live-name-fade',
        },
        // While someone types, the tag stays hidden (each keystroke restarts this), so it doesn't cover the line
        // above; it shows once they pause, then fades. A selection shows it right away.
        '@keyframes live-name-fade': { '0%, 22%': { opacity: 0 }, '28%, 80%': { opacity: 1 }, '100%': { opacity: 0 } },
        '@keyframes live-name-sel': { '0%, 75%': { opacity: 1 }, '100%': { opacity: 0 } },
      }}
    >
      {value.slice(0, a)}
      {head <= anchor && caretAt === a && caret}
      {b > a && <span style={{ background: `${color}40` }}>{value.slice(a, b)}</span>}
      {head > anchor && caret}
      {/* The rest of the word, which takes the caret along when it goes on in the next line. */}
      {/^\S{0,99}/.exec(value.slice(b, b + 99))[0]}
    </Box>
  );
}

const MarkdownField = forwardRef(function MarkdownField({ value, styled = true, cursors, flash, sx, minRows, ...props }, ref) {
  const on = styled && value.length < MAX_STYLED;
  return (
    <Box sx={{ position: 'relative' }}>
      {/* On phones the page itself scrolls, under the bar and the tools: the browser keeps the line being typed clear of them. */}
      <GlobalStyles styles={{ html: { scrollPadding: '64px 0 calc(68px + env(safe-area-inset-bottom))', ...NO_STROKE } }} />
      {on && (
        <Box
          aria-hidden
          sx={(t) => ({
            ...TEXT,
            position: 'absolute',
            inset: 0,
            pt: '4px',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'break-word',
            wordBreak: 'break-word',
            pointerEvents: 'none',
            color: 'text.primary',
            '& .md-dim': { color: 'text.disabled' },
            '& .md-marker': { color: t.palette.primary.main },
            '& .md-heading, & .md-strong': { WebkitTextStroke: STROKE },
            '& .md-heading': { color: t.palette.mode === 'dark' ? '#fff' : '#000' },
            // Sizes can't change (the text must stay lined up with the textarea), so headings stand
            // out by weight, an accent mark and, for H1 and H2, an underline.
            '& .md-hash': { color: t.palette.primary.main, WebkitTextStroke: STROKE },
            '& .md-h1': { WebkitTextStroke: '1.1px currentColor', textDecoration: 'underline', textDecorationColor: t.palette.primary.main, textDecorationThickness: '3px', textUnderlineOffset: '5px', textDecorationSkipInk: 'none' },
            '& .md-h2': { WebkitTextStroke: '0.8px currentColor', textDecoration: 'underline', textDecorationColor: alpha(t.palette.primary.main, 0.55), textDecorationThickness: '2px', textUnderlineOffset: '5px', textDecorationSkipInk: 'none' },
            '& .md-link': { color: t.palette.mode === 'dark' ? t.palette.primary.light : t.palette.primary.dark },
            '& .md-code, & .md-code-line': { bgcolor: t.palette.mode === 'dark' ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)', borderRadius: '3px' },
            '& .md-done': { color: 'text.secondary', ...struck },
            '& .md-due': { color: 'text.secondary', bgcolor: alpha(t.palette.primary.main, 0.16), borderRadius: '6px', boxShadow: `0 0 0 2px ${alpha(t.palette.primary.main, 0.16)}` },
          })}
        >
          <Mirror value={value} />
          {'​'}
        </Box>
      )}
      {flash && (
        <Box aria-hidden key={`flash${flash.key}`} sx={{ ...TEXT, position: 'absolute', inset: 0, pt: '4px', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', wordBreak: 'break-word', pointerEvents: 'none', color: 'transparent' }}>
          {value.slice(0, flash.start)}
          <Box component="span" className="line-flash" sx={flashSx}>
            {value.slice(flash.start, flash.end) || ' '}
          </Box>
        </Box>
      )}
      {(cursors || []).map((c) => (
        <CursorLayer key={`${c.client}:${c.head}:${c.anchor}`} value={value} cursor={c} textSx={TEXT} />
      ))}
      <InputBase
        {...props}
        inputRef={ref}
        value={value}
        inputComponent={GrowTextarea}
        inputProps={{ ...props.inputProps, minRows }}
        sx={[
          { ...TEXT, alignItems: 'flex-start', width: '100%', p: 0, pt: '4px', pb: '5px', '& textarea': GROW_SX },
          on && {
            '& textarea': { color: 'transparent', caretColor: (t) => t.palette.text.primary, WebkitTextFillColor: 'transparent' },
            '& textarea::placeholder': { WebkitTextFillColor: 'currentColor', color: 'text.secondary', opacity: 0.7 },
            '& textarea::selection': { bgcolor: (t) => alpha(t.palette.accent.main, 0.35) },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      />
    </Box>
  );
});

export default MarkdownField;
