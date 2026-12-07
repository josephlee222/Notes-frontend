import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Box } from '@mui/material';

export default function Markdown({ children }) {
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
      })}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children || ''}</ReactMarkdown>
    </Box>
  );
}
