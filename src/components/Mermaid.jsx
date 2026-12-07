import { useEffect, useId, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

let mermaidPromise = null;
const loadMermaid = () => (mermaidPromise ||= import('mermaid').then((m) => m.default));

export default function Mermaid({ code }) {
  const theme = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svg, setSvg] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    loadMermaid()
      .then(async (mermaid) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: theme.palette.mode === 'dark' ? 'dark' : 'neutral' });
        const { svg } = await mermaid.render(`m${id}${Date.now()}`, code);
        if (alive) {
          setSvg(svg);
          setError(null);
        }
      })
      .catch((e) => alive && setError(e?.message || 'Diagram error'));
    return () => {
      alive = false;
    };
  }, [code, id, theme.palette.mode]);
  if (error)
    return (
      <Box component="pre" sx={{ color: 'error.main', whiteSpace: 'pre-wrap' }}>
        <Typography variant="caption">Diagram error: {String(error).split('\n')[0]}</Typography>
        {'\n'}
        {code}
      </Box>
    );
  if (!svg)
    return (
      <Box sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={24} />
      </Box>
    );
  return <Box className="mermaid-diagram" sx={{ my: 1, overflowX: 'auto', '& svg': { maxWidth: '100%', height: 'auto' } }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
