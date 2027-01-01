// One line that says whether the module can be packed, and leads to what is in the way.
import { Box, ButtonBase, CircularProgress } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Icon, t, tn } from 'notes-kit/react';

const LOOKS = {
  light: { good: ['#e3f2e8', '#14602f'], warning: ['#fdf0d5', '#7a4a00'], error: ['#fce8e6', '#a50e0e'] },
  dark: { good: ['#1f3a2a', '#8fd4a5'], warning: ['#3d2f12', '#ffc970'], error: ['#442323', '#f6aea9'] },
};

/** problems: the list of useProblems(); looked: whether it is about the module as it is now. */
export function Checked({ problems, looked, onShow }) {
  const count = (level) => problems.filter((p) => p.level === level).length;
  const [errors, warnings, hints] = [count('error'), count('warning'), count('hint')];
  const kind = !looked ? 'wait' : errors ? 'error' : warnings ? 'warning' : 'good';
  const { icon, text } = {
    wait: { text: t('Looking it over') },
    error: { icon: ErrorOutlineRounded, text: tn(errors, 'One mistake has to go first', '{n} mistakes have to go first') },
    warning: { icon: WarningAmberRounded, text: tn(warnings, 'One thing to look at. It can be packed anyway.', '{n} things to look at. It can be packed anyway.') },
    good: { icon: CheckCircleOutlineRounded, text: hints ? tn(hints, 'All is well. There is one idea.', 'All is well. There are {n} ideas.') : t('All is well. It can be packed.') },
  }[kind];
  const more = looked && problems.length > 0;
  return (
    <Box role="status">
      <Box
        component={more ? ButtonBase : 'div'}
        onClick={more ? onShow : undefined}
        sx={(theme) => {
          const [ground, ink] = LOOKS[theme.palette.mode][kind] || [theme.palette.action.hover, theme.palette.text.secondary];
          return {
            ...{ display: 'flex', width: '100%', alignItems: 'center', gap: 1.5, minHeight: 48, px: 2, py: 1, borderRadius: '14px', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.4 },
            ...{ bgcolor: ground, color: ink, transition: 'background-color 200ms, color 200ms, filter 150ms', '&:hover': more ? { filter: theme.palette.mode === 'dark' ? 'brightness(1.12)' : 'brightness(0.97)' } : undefined },
          };
        }}
      >
        {icon ? <Icon of={icon} sx={{ fontSize: 22, flex: 'none' }} /> : <CircularProgress size={18} color="inherit" sx={{ m: '2px', flex: 'none' }} />}
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{text}</Box>
        {more && <ChevronRightRounded sx={{ fontSize: 22, flex: 'none', mr: -0.5 }} />}
      </Box>
    </Box>
  );
}
