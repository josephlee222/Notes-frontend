// A wide card of the first page: another way to begin than the templates. They stand beside each other, on a phone under each other.
import { Box, ButtonBase, CircularProgress, Typography } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { t } from 'notes-kit/react';
import { Tile } from '../ui/controls.jsx';

/** What they are in. Nothing in it takes no room. */
export const WideCards = ({ children }) => <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', '&:not(:empty)': { mb: 1.5 } }}>{children}</Box>;

/** first: the one that stands out; coming: what it opens is being fetched. */
export function WideCard({ icon, title, text, onClick, first = false, coming = false }) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        minWidth: 0, minHeight: { xs: 76, sm: 96 }, display: 'flex', justifyContent: 'flex-start', gap: 2, px: { xs: 1.75, sm: 2.5 }, py: 1.75, textAlign: 'left', borderRadius: '20px', border: 1, overflowWrap: 'anywhere',
        ...(first ? { borderColor: 'transparent', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } : { borderColor: 'divider', bgcolor: 'background.paper' }),
        transition: 'border-color 200ms, box-shadow 200ms', '@media (hover: hover)': { '&:hover': { ...(!first && { borderColor: 'text.disabled' }), boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)' } },
      }}
    >
      <Tile icon={icon} color={first ? 'accent.main' : 'action.hover'} sx={{ color: first ? 'accent.contrastText' : 'text.primary' }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="div" variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.35 }}>{title}</Typography>
        <Typography component="div" variant="body2" sx={{ color: first ? 'inherit' : 'text.secondary' }}>{text}</Typography>
      </Box>
      {/* (Only when it takes a while.) */}
      <Box sx={{ flex: 'none', display: 'grid', placeItems: 'center', width: 24, height: 24, color: first ? 'inherit' : 'text.secondary' }}>
        {coming ? <CircularProgress size={18} color="inherit" aria-label={t('Loading')} sx={{ animation: 'wait 200ms linear 300ms backwards', '@keyframes wait': { from: { opacity: 0 } } }} /> : <ChevronRightRounded />}
      </Box>
    </ButtonBase>
  );
}
