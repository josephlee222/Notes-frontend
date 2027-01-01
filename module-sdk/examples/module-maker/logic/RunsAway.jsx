// A word about what runs where one can't see it just now: on another screen, or further away on this one. It leads there, and nothing goes there by itself: that would take away what
// somebody is at. Nothing is told aloud either, as what runs every second would never be quiet.
import { useEffect, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import { t } from 'notes-kit/react';
import { useTrace } from '../preview/store.js';
import { viewOf } from '../preview/viewOf.js';
import { useProject } from '../state/useProject.jsx';
import { screenTitle } from '../ui/screenTitle.js';
import { runs } from '../ui/runs.js';
import { STAYS, watchAway } from './away.js';

/** file: the one that the editor shows; there: { inSight(places), show(place) } of it, see blocks/useLights.js and code/useRuns.js. */
export function RunsAway({ file, there, sx }) {
  const { key, project, view, setView } = useProject();
  const trace = useTrace(key);
  const [away, setAway] = useState(null); // { file, at }: the last that ran out of sight
  const [held, setHeld] = useState(false); // pointed at, or it has the focus
  const now = useRef(null);
  useEffect(() => void (now.current = { there }));
  useEffect(() => (trace ? watchAway(trace, { file, inSight: (places) => now.current.there.inSight(places), say: setAway }) : undefined), [trace, file]);
  useEffect(() => {
    if (!away || held) return undefined;
    const timer = setTimeout(() => setAway(null), STAYS);
    return () => clearTimeout(timer);
  }, [away, held]);

  const isHere = away?.file === file;
  const to = away && !isHere && viewOf(project, { file: away.file, [typeof away.at === 'number' ? 'line' : 'block']: away.at });
  if (!away || view.preview || view.guide != null || !(isHere || to)) return null;
  const go = () => {
    setAway(null);
    setHeld(false);
    if (isHere) there.show(away.at);
    else setView(to);
  };
  return (
    <Box
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      sx={{
        ...{ position: 'absolute', zIndex: 6, bottom: 20, left: 0, right: 0, mx: 'auto', width: 'fit-content', maxWidth: 'calc(100% - 32px)', display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 44, pl: 2, pr: '7px' },
        ...{ borderRadius: '22px', border: '1px solid transparent', bgcolor: (th) => (th.palette.mode === 'dark' ? '#3a3a3d' : '#202022'), color: '#fff', fontSize: '0.875rem', fontWeight: 500, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.24)' },
        ...{ animation: 'maker-away 150ms ease-out', '@keyframes maker-away': { from: { opacity: 0, transform: 'translateY(8px)' } } },
        ...sx,
      }}
    >
      <Box component="span" aria-hidden sx={{ flex: 'none', width: 10, height: 10, borderRadius: '50%', bgcolor: runs({ mode: 'dark' }) }} />
      <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isHere ? t('It runs further away') : t('It runs in “{name}”', { name: nameOf(project, away.file) })}</Box>
      <Button size="small" color="inherit" onClick={go} sx={{ flex: 'none', minWidth: 0, minHeight: 32, px: 1.75, py: 0, borderRadius: '16px', bgcolor: 'rgba(255, 255, 255, 0.16)', '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.24)' }, '&::after': { content: '""', position: 'absolute', inset: '-7px' } }}>{t('Show')}</Button>
    </Box>
  );
}
const nameOf = (project, file) => (project.files[file] != null ? file : screenTitle(project, file.replace(/\.js$/, '')));
