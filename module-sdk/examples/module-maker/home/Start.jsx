// What a new module can start from: cards beside each other, on a phone in a line that goes on at the side.
import { useState } from 'react';
import { Box, ButtonBase, CircularProgress, Typography } from '@mui/material';
import { openPage, show, snack, t, trouble } from 'notes-kit/react';
import { TEMPLATES } from '../templates/index.js';
import { Tile } from '../ui/controls.jsx';
import { NewModule } from './NewModule.jsx';

export function Start() {
  const [coming, setComing] = useState(null); // the one that is fetched
  async function start(template) {
    if (coming) return;
    setComing(template.id);
    try {
      const project = await template.load();
      setComing(null);
      const key = await show(NewModule, { from: t(template.name), project });
      if (key) openPage('project', { id: key });
    } catch (e) {
      setComing(null);
      snack(trouble(e, t("That couldn't be fetched. Try again.")));
    }
  }
  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5,
        gridTemplateColumns: { sm: 'repeat(auto-fill, minmax(140px, 1fr))' },
        // (The line goes to the edges of the page, so that one sees that there is more.)
        gridAutoFlow: { xs: 'column', sm: 'row' }, gridAutoColumns: { xs: '136px', sm: 'auto' }, mx: { xs: -2, sm: 0 }, px: { xs: 2, sm: 0 }, py: { xs: '4px', sm: 0 }, my: { xs: '-4px', sm: 0 },
        overflowX: { xs: 'auto', sm: 'visible' }, overscrollBehaviorX: 'contain', scrollSnapType: { xs: 'x proximity', sm: 'none' }, scrollPaddingInline: '16px', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      {TEMPLATES.map((template) => (
        <Box component="li" key={template.id} sx={{ display: 'flex', scrollSnapAlign: 'start', minWidth: 0 }}>
          <ButtonBase onClick={() => start(template)} sx={card(!template.color)}>
            <Tile color={template.color || 'accent.main'} icon={template.icon} size={36} sx={{ borderRadius: '11px', ...(!template.color && { color: 'accent.contrastText' }) }} />
            <Box sx={{ minWidth: 0, width: '100%' }}>
              <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>{t(template.name)}</Typography>
              <Typography variant="caption" component="div" sx={{ color: template.color ? 'text.secondary' : 'inherit', lineHeight: 1.4, mt: '1px' }}>{t(template.about)}</Typography>
            </Box>
            {coming === template.id && <CircularProgress size={18} color="inherit" aria-label={t('Loading')} sx={{ position: 'absolute', top: 14, right: 14, animation: 'wait 200ms linear 300ms backwards', '@keyframes wait': { from: { opacity: 0 } } }} />}
          </ButtonBase>
        </Box>
      ))}
    </Box>
  );
}

/** first: the empty one stands out. */
const card = (first) => ({
  flex: 1, minWidth: 0, minHeight: 124, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 1.25, p: 1.75, textAlign: 'left', borderRadius: '16px', border: 1,
  borderColor: first ? 'transparent' : 'divider', bgcolor: first ? 'primaryContainer.main' : 'background.paper', color: first ? 'primaryContainer.contrastText' : 'text.primary', overflowWrap: 'anywhere',
  transition: 'border-color 200ms, box-shadow 200ms', '@media (hover: hover)': { '&:hover': { ...(!first && { borderColor: 'text.disabled' }), boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)' } },
});
