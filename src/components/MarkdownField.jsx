import { forwardRef, memo } from 'react';
import { Box, InputBase } from '@mui/material';
import { alpha } from '@mui/material/styles';

// A plain textarea with a styled copy of its text drawn underneath, so Markdown reads less raw while
// editing. Only colour, stroke and underlines change (never font size or weight), so the two layers stay aligned.
const STROKE = '0.45px currentColor';

function inline(text, key) {
  const out = [];
  const re = /(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\[\[[^\]\n]+\]\]|!?\[[^\]\n]*\]\([^)\n]*\))/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith('**') || t.startsWith('__')) {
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

const Mirror = memo(function Mirror({ value }) {
  const lines = value.split('\n');
  let fence = false;
  return lines.map((line, n) => {
    const nl = n < lines.length - 1 ? '\n' : '';
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence;
      return (
        <span key={n} className="md-dim">
          {line + nl}
        </span>
      );
    }
    if (fence)
      return (
        <span key={n} className="md-code-line">
          {line + nl}
        </span>
      );
    let m = /^(#{1,6}\s+)(.*)$/.exec(line);
    if (m)
      return (
        <span key={n}>
          <span className="md-hash">{m[1]}</span>
          <span className={`md-heading md-h${Math.min(m[1].trim().length, 3)}`}>{m[2]}</span>
          {nl}
        </span>
      );
    if (/^\s*\|/.test(line)) {
      return (
        <span key={n}>
          {line.split(/(\|)/).map((p, i) => (p === '|' || /^[\s:-]+$/.test(p) ? <span key={i} className="md-dim">{p}</span> : p))}
          {nl}
        </span>
      );
    }
    m = /^(\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|\s*>\s?)(.*)$/.exec(line);
    if (m) {
      const done = /\[[xX]\]/.test(m[1]);
      return (
        <span key={n}>
          <span className="md-marker">{m[1]}</span>
          <span className={done ? 'md-done' : undefined}>{inline(m[2], n)}</span>
          {nl}
        </span>
      );
    }
    return (
      <span key={n}>
        {inline(line, n)}
        {nl}
      </span>
    );
  });
});

const MAX_STYLED = 30000;

const MarkdownField = forwardRef(function MarkdownField({ value, styled = true, sx, ...props }, ref) {
  const on = styled && value.length < MAX_STYLED;
  const text = { fontSize: 16, lineHeight: 1.6, fontFamily: 'inherit', letterSpacing: 'normal' };
  return (
    <Box sx={{ position: 'relative' }}>
      {on && (
        <Box
          aria-hidden
          sx={(t) => ({
            ...text,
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
            '& .md-done': { color: 'text.secondary', textDecoration: 'line-through' },
          })}
        >
          <Mirror value={value} />
          {'​'}
        </Box>
      )}
      <InputBase
        {...props}
        inputRef={ref}
        value={value}
        multiline
        sx={[
          { ...text, alignItems: 'flex-start', width: '100%', p: 0, pt: '4px', pb: '5px' },
          on && {
            '& textarea': { color: 'transparent', caretColor: (t) => t.palette.text.primary, WebkitTextFillColor: 'transparent' },
            '& textarea::placeholder': { WebkitTextFillColor: 'currentColor', color: 'text.secondary', opacity: 0.7 },
            '& textarea::selection': { bgcolor: 'rgba(255,179,0,.35)' },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      />
    </Box>
  );
});

export default MarkdownField;
