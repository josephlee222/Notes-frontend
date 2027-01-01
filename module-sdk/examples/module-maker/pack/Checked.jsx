// One line that says whether the module can be packed, and leads to what is in the way.
import { Box, ButtonBase, CircularProgress } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { Icon, t, tn } from 'notes-kit/react';
import { STATE_ICONS, stateLook } from '../ui/stateLook.js';

/** problems: the list of useProblems(); looked: whether it is about the module as it is now. */
export function Checked({ problems, looked, onShow }) {
  const count = (level) => problems.filter((p) => p.level === level).length;
  const [errors, warnings, hints] = [count('error'), count('warning'), count('hint')];
  const kind = !looked ? 'wait' : errors ? 'error' : warnings ? 'warning' : 'good';
  const text = {
    wait: t('Looking it over'),
    error: tn(errors, 'One mistake has to go first', '{n} mistakes have to go first'),
    warning: tn(warnings, 'One thing to look at. It can be packed anyway.', '{n} things to look at. It can be packed anyway.'),
    good: hints ? tn(hints, 'All is well. There is one idea.', 'All is well. There are {n} ideas.') : t('All is well. It can be packed.'),
  }[kind];
  const more = looked && problems.length > 0;
  return (
    <Box role="status">
      <Box
        component={more ? ButtonBase : 'div'}
        onClick={more ? onShow : undefined}
        sx={[stateLook(kind), { transition: 'background-color 200ms, color 200ms, filter 150ms' }, more && { '&:hover': { filter: ({ palette }) => (palette.mode === 'dark' ? 'brightness(1.12)' : 'brightness(0.97)') } }]}
      >
        {STATE_ICONS[kind] ? <Icon of={STATE_ICONS[kind]} sx={{ fontSize: 22, flex: 'none' }} /> : <CircularProgress size={18} color="inherit" sx={{ m: '2px', flex: 'none' }} />}
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{text}</Box>
        {more && <ChevronRightRounded sx={{ fontSize: 22, flex: 'none', mr: -0.5 }} />}
      </Box>
    </Box>
  );
}
