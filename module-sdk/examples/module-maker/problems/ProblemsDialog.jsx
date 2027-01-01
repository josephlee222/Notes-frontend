// What to look at: mistakes, what is likely wrong, and ideas. A press goes to where it is; some can be put right from here.
import { useEffect, useMemo, useRef } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { Icon, say, t, tn } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { arrive } from '../ui/arrive.js';
import { Sheet } from '../ui/controls.jsx';
import { problemIcon } from './icons.js';
import { problemsNow, useProblems } from './useProblems.js';

const LEVELS = [
  { level: 'error', icon: ErrorRounded, name: () => t('Mistakes'), about: () => t("The module can't be packed while these are there."), color: 'error.main' },
  { level: 'warning', icon: WarningAmberRounded, name: () => t('Worth a look'), about: () => t("Something may not work the way it's meant to."), color: (theme) => (theme.palette.mode === 'dark' ? '#ffb74d' : '#9a5b00') },
  { level: 'hint', icon: LightbulbOutlined, name: () => t('Ideas'), about: () => t('The module works without these, too.'), color: 'text.secondary' },
];

export function ProblemsDialog({ open, close }) {
  const it = useProject();
  const { change, setView } = it;
  const problems = useProblems();
  const list = useRef(null);
  // (What was changed a moment ago is in it, too.)
  useEffect(() => void problemsNow(it), []); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => LEVELS.map((l) => ({ ...l, problems: problems.filter((p) => p.level === l.level) })).filter((g) => g.problems.length), [problems]);

  // (Closes with true when it goes somewhere: what was open below it closes then, too.)
  const go = ({ at, cell }) => {
    close(true);
    setView(at);
    arrive(cell);
  };
  const fix = async (problem, e) => {
    const at = [...list.current.querySelectorAll('[data-fix]')].indexOf(e.currentTarget);
    change((p) => problem.fix.run(p));
    const left = await problemsNow(it);
    say(left.length ? tn(left.length, 'Done. {n} more.', 'Done. {n} more.') : t('Done. There is nothing left to look at.'));
    // (The button is gone with its line: the next one takes the cursor.)
    requestAnimationFrame(() => {
      const buttons = list.current?.querySelectorAll('[data-fix]') || [];
      (buttons[Math.min(at, buttons.length - 1)] || list.current)?.focus();
    });
  };
  return (
    <Sheet open={open} onClose={() => close()} title={t('What to look at')} width={600}>
      <Box ref={list} tabIndex={-1} sx={{ outline: 'none' }}>
        {!problems.length && <Nothing />}
        {groups.map((group) => (
          <Box key={group.level} component="section" aria-label={group.name()} sx={{ '& + &': { mt: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
              <Icon of={group.icon} sx={{ fontSize: 20, color: group.color }} />
              <Typography component="h3" variant="body1" sx={{ fontWeight: 600 }}>{group.name()}</Typography>
              <Typography variant="body2" color="textSecondary">{group.problems.length}</Typography>
            </Box>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>{group.about()}</Typography>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: 1, borderColor: 'divider', borderRadius: '16px', overflow: 'hidden' }}>
              {group.problems.map((p) => (
                <Line key={p.id} problem={p} onGo={() => go(p)} onFix={(e) => fix(p, e)} />
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Sheet>
  );
}

function Line({ problem: { text, where, icon, fix }, onGo, onFix }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', '& + &': { borderTop: 1, borderColor: 'divider' } }}>
      <ButtonBase onClick={onGo} sx={{ flex: 1, minWidth: 0, minHeight: 60, pl: 2, pr: fix ? 1 : 2, py: 1.25, gap: 2, justifyContent: 'flex-start', textAlign: 'left', '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 150ms' }}>
        <Icon of={problemIcon(icon)} sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{text}</Typography>
          <Typography variant="caption" color="textSecondary" component="div" noWrap>{where}</Typography>
        </Box>
      </ButtonBase>
      {fix && (
        <Button data-fix size="small" onClick={onFix} sx={{ flex: '0 1 auto', maxWidth: '42%', mr: 1, px: 1.5, textAlign: 'center', lineHeight: 1.3 }}>
          {fix.label}
        </Button>
      )}
    </Box>
  );
}

const Nothing = () => (
  <Box sx={{ textAlign: 'center', py: 4, px: 2 }}>
    <Box sx={(theme) => ({ width: 72, height: 72, mx: 'auto', mb: 2, borderRadius: '50%', display: 'grid', placeItems: 'center', ...(theme.palette.mode === 'dark' ? { bgcolor: '#1f3a2a', color: '#81c995' } : { bgcolor: '#e3f2e8', color: '#1b7340' }) })}>
      <CheckRounded sx={{ fontSize: 36 }} />
    </Box>
    <Typography variant="body1" sx={{ fontWeight: 600 }}>{t('Nothing to look at')}</Typography>
    <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>{t('Mistakes and ideas for this module show up here while you work.')}</Typography>
  </Box>
);
