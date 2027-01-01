// What isn't right in an answer, and what was left out of it.
import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Icon, num, t } from 'notes-kit/react';
import { GroupName } from '../ui/controls.jsx';
import { stateInk } from '../ui/stateLook.js';

const MOST = 6; // at first
const ICONS = { error: ErrorRounded, warning: WarningAmberRounded, hint: InfoOutlined };

/** told: see answer.js. */
export function Told({ told }) {
  const [all, setAll] = useState(false);
  if (!told.length) return null;
  const shown = all ? told : told.slice(0, MOST);
  return (
    <Box component="section" aria-label={t('What to look at')} sx={{ mt: 2 }}>
      <GroupName sx={{ mb: 1 }}>{t('What to look at')}</GroupName>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: 1, borderColor: 'divider', borderRadius: '14px' }}>
        {shown.map(({ level, text, where }, i) => (
          <Box component="li" key={i} sx={{ display: 'flex', gap: 1.5, px: 1.5, py: 1, '& + &': { borderTop: 1, borderColor: 'divider' } }}>
            <Icon of={ICONS[level]} sx={{ fontSize: 20, flex: 'none', color: stateInk(level) }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{text}</Typography>
              {where && <Typography variant="caption" color="textSecondary" component="div" sx={{ overflowWrap: 'anywhere' }}>{where}</Typography>}
            </Box>
          </Box>
        ))}
      </Box>
      {shown.length < told.length && <Button size="small" color="inherit" onClick={() => setAll(true)} sx={{ mt: 0.5 }}>{t('Show all {n}', { n: num(told.length) })}</Button>}
    </Box>
  );
}
