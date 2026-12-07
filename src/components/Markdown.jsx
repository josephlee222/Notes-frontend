import { Children, cloneElement, isValidElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Box } from '@mui/material';

// Flip the "[ ]" / "[x]" marker of the task list item that starts at `offset`.
const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;

export function toggleTask(content, offset) {
  const re = /\[( |x|X)\]/g;
  re.lastIndex = offset;
  const m = re.exec(content);
  if (!m || content.slice(offset, m.index).includes('\n')) return content;
  const next = m[1] === ' ' ? '[x]' : '[ ]';
  return content.slice(0, m.index) + next + content.slice(m.index + 3);
}

export default function Markdown({ children, onToggleTask }) {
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
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children || ''}
      </ReactMarkdown>
    </Box>
  );
}
