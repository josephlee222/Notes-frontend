import { useEffect, useId, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import DOMPurify from 'dompurify';
import { loadPart } from '../../lazyPart';
import { t } from '../../i18n';

let mermaidPromise = null;
const loadMermaid = () =>
  (mermaidPromise ||= loadPart(() => import('mermaid')).then(
    (m) => m.default,
    (e) => {
      mermaidPromise = null; // fetched again for the next diagram
      throw Object.assign(e, { download: true });
    },
  ));

export default function Mermaid({ code }) {
  const theme = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [svg, setSvg] = useState(null);
  const [error, setError] = useState(null);
  const [failed, setFailed] = useState(null);
  if (failed) throw failed; // to the BlockBoundary around it, which shows the code and offers to try again
  useEffect(() => {
    let alive = true;
    loadMermaid()
      .then(async (mermaid) => {
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', maxTextSize: 50000, theme: theme.palette.mode === 'dark' ? 'dark' : 'neutral' });
        const { svg } = await mermaid.render(`m${id}${Date.now()}`, code);
        // Mermaid's strict mode already cleans labels; sanitize the finished SVG again before inserting it.
        const clean = DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true, html: true }, ADD_TAGS: ['foreignobject'], HTML_INTEGRATION_POINTS: { foreignobject: true }, FORBID_TAGS: ['script', 'iframe', 'object', 'embed'], FORBID_ATTR: ['onerror', 'onload'] });
        if (alive) {
          setSvg(clean);
          setError(null);
        }
      })
      .catch((e) => alive && (e?.download ? setFailed(e) : setError(e?.message || t('Diagram error'))));
    return () => {
      alive = false;
    };
  }, [code, id, theme.palette.mode]);
  if (error)
    return (
      <Box component="pre" sx={{ color: 'error.main', whiteSpace: 'pre-wrap' }}>
        <Typography variant="caption">{t('Diagram error: {error}', { error: String(error).split('\n')[0] })}</Typography>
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
  return <Box className="mermaid-diagram" sx={{ my: 1, overflowX: 'auto', '& svg': { display: 'block', mx: 'auto', maxWidth: '100%', height: 'auto' } }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
