import { memo } from 'react';
import { Box, useTheme } from '@mui/material';
import Add from '@mui/icons-material/Add';
import CheckBox from '@mui/icons-material/CheckBox';
import { t, tx } from '../../i18n';
import { struck } from '../../markdown/listLook';
import { DUR, EASE, transition } from '../../motion';
import { leading, NOTE_FONT } from '../../noteText';
import { useShownColors } from './shownAccent';

// (Only to be seen in a contrast theme of Windows, which draws no backgrounds.)
const EDGE = { outline: '1px solid transparent', outlineOffset: '-1px' };

/**
 * A note and the round button as they look with what is chosen. Only a picture. The fonts and sizes are those of the app; the
 * colours are ahead of it while one is dragged, and go to `style`, which makes no new CSS.
 */
export default memo(function LookPreview({ inDialog }) {
  const c = useShownColors();
  const dark = useTheme().palette.mode === 'dark';
  const desk = !dark ? c.desk : inDialog ? c.background : c.surfaceSearch;
  return (
    <Box
      aria-hidden
      inert
      sx={{
        ...EDGE,
        display: 'flex',
        alignItems: 'flex-end',
        gap: 1.5,
        p: 1.75,
        borderRadius: '20px',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        bgcolor: 'var(--desk)',
        // (A phone's bar that has content under it is about as light as a desk in the dark.)
        ...(dark && { transition: transition('background-color', DUR.short4, EASE.linear), '.scrolled ~ * &': { bgcolor: 'var(--page)' } }),
      }}
      style={{ '--desk': desk, '--page': c.background }}
    >
      <Box sx={{ flex: 1, minWidth: 0, px: 1.75, py: 1.25, border: 1, borderRadius: '16px', fontFamily: NOTE_FONT, fontSize: '0.875rem', lineHeight: leading(1.6), overflowWrap: 'anywhere' }} style={{ backgroundColor: c.paper, borderColor: c.border }}>
        <Box sx={{ fontSize: '1rem', fontWeight: 600 }}>{t('Trip to Kyoto')}</Box>
        <Box>
          {tx('Lunch in <b>Gion</b>, then the <a>garden</a>', {
            b: (words) => <b>{words}</b>,
            a: (words) => <span style={{ color: c.primaryDark, textDecoration: 'underline' }}>{words}</span>,
          })}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
          <CheckBox sx={{ fontSize: '1.25rem', ml: '-2px' }} style={{ color: c.primary }} />
          <span style={struck}>{t('Buy the rail pass')}</span>
        </Box>
        <Box component="span" sx={{ ...EDGE, display: 'inline-block', mt: 0.75, px: 1.25, borderRadius: '8px', fontFamily: 'fontFamily', fontSize: '0.75rem', fontWeight: 500, lineHeight: 2 }} style={{ backgroundColor: c.primaryContainer, color: c.onPrimaryContainer }}>
          {t('Travel')}
        </Box>
      </Box>
      <Box sx={{ ...EDGE, flexShrink: 0, display: 'grid', placeItems: 'center', width: 56, height: 56, borderRadius: '16px', boxShadow: '0 3px 8px rgba(0,0,0,.25)' }} style={{ backgroundColor: c.accent, color: c.onAccent }}>
        <Add />
      </Box>
    </Box>
  );
});
