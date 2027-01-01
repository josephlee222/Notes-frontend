// "See it run" in words: the switch, and what ran, event by event. It is also how one sees it where the preview covers the editor, or without seeing at all.
import { useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Switch, Typography } from '@mui/material';
import { dateText, t, tn } from 'notes-kit/react';
import { addHandler } from '../blocks/edit.js';
import { CATEGORIES } from '../blocks/catalogue.js';
import { goToHandler } from '../layout/goToHandler.js';
import { screenOfPart } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { useEvents } from './store.js';
import { viewOf } from './viewOf.js';

const HEAD = 44; // px: the line with the switch, which stays at the top

/** onGo(fields): to the place in the editor. */
export function Steps({ of: { store, settings, see, player }, onGo }) {
  const open = useProject();
  const { project } = open;
  const events = useEvents(store);
  const [chosen, choose] = useState({}); // id of an event -> whether somebody opened or closed it
  const [since, setSince] = useState(Infinity); // the last event when somebody went up: it and those after it stay open, so that nothing moves under their eyes
  const box = useRef(null);
  const list = useRef(null);
  const last = events.findLast((event) => !event.line)?.id ?? 0;
  /** Where the newest one is in sight, from its beginning. */
  const end = () => Math.min(box.current.scrollHeight - box.current.clientHeight, (list.current?.lastElementChild?.offsetTop ?? 0) - HEAD);
  useLayoutEffect(() => {
    if (since === Infinity) box.current.scrollTop = end();
  }, [events, since]);
  const onScroll = () => {
    const up = box.current.scrollTop < end() - 24;
    if (up !== since < Infinity) setSince(up ? last : Infinity);
  };
  return (
    <Box ref={box} onScroll={onScroll}>
      <Box component="label" sx={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', alignItems: 'center', gap: 1.5, minHeight: HEAD, pl: 2, pr: 1, py: 0.5, bgcolor: 'background.paper', cursor: 'pointer' }}>
        <Typography variant="body2" color="textSecondary" sx={{ flex: 1, minWidth: 0 }}>{settings.steps ? t('Each block lights up as it runs') : t('Each block lights up as it runs, and what ran is listed here.')}</Typography>
        <Switch checked={settings.steps} onChange={(e) => see(e.target.checked)} slotProps={{ input: { 'aria-label': t('See it run') } }} />
      </Box>
      {settings.steps && !last && player.run?.sites && (
        <Typography variant="body2" color="textSecondary" sx={{ px: 2, pt: 0.5 }}>{player.run.count ? t('Press something in the preview. What runs shows here.') : t('No blocks or code run in this module yet.')}</Typography>
      )}
      <Box ref={list} component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {events.map((event) =>
          event.line ? (
            event.id < last && <Box key={event.id} component="li" role="separator" aria-label={t('It started again')} sx={{ mx: 2, my: 0.75, borderTop: 1, borderColor: 'divider' }} />
          ) : (
            <Event key={event.id} {...event} open={chosen[event.id] ?? (event.id === last || event.id >= since)} onOpen={(yes) => choose({ ...chosen, [event.id]: yes })}>
              {event.steps.map((step) => <Step key={`${step.file} ${step.at}`} {...step} onPress={() => onGo(viewOf(project, step))} />)}
              {event.hint && (
                <Box sx={{ pl: 2, pr: 1 }}>
                  <Typography variant="body2" color="textSecondary">{t('Nothing happens then yet.')}</Typography>
                  <Button size="small" onClick={() => goToHandler(open, { addHandler }, { kind: 'pressed', part: event.hint })} sx={{ ml: -2.5 }}>
                    {project.logic[screenOfPart(project, event.hint)]?.use === 'code' ? t('Write code') : t('Add blocks')}
                  </Button>
                </Box>
              )}
            </Event>
          ),
        )}
      </Box>
    </Box>
  );
}

const rowLook = { width: 1, justifyContent: 'flex-start', gap: 1.25, minHeight: 32, '@media (pointer: coarse)': { minHeight: 44 }, pl: 2, pr: 2, textAlign: 'left', fontSize: '0.8125rem', '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' } };
const quiet = { flex: 'none', fontSize: '0.75rem', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' };

/** One thing that happened, and under it what ran. Closed it is one line. */
function Event({ text, time, times, steps, open, onOpen, children }) {
  return (
    <li>
      <Box component="h3" sx={{ m: 0, font: 'inherit' }}>
        <ButtonBase aria-expanded={steps.length ? open : undefined} onClick={() => steps.length && onOpen(!open)} sx={{ ...rowLook, ...(!steps.length && { cursor: 'default', '&:hover': {} }) }}>
          <Box component="span" sx={{ flex: '0 1 auto', minWidth: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{text}</Box>
          {times > 1 && <Box component="span" aria-label={tn(times, '{n} time', '{n} times')} sx={{ ...quiet, px: 0.75, borderRadius: '10px', bgcolor: 'action.hover', fontWeight: 600, lineHeight: '20px' }}>×{times}</Box>}
          {!open && steps.length > 0 && <Box component="span" sx={quiet}>{tn(steps.length, '{n} step', '{n} steps')}</Box>}
          <Box component="time" sx={{ ...quiet, ml: 'auto' }}>{dateText(time, { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</Box>
        </ButtonBase>
      </Box>
      {open && children}
    </li>
  );
}
/** One block that ran, or one line. */
function Step({ text, category, says, onPress }) {
  const color = CATEGORIES.find((c) => c.id === category);
  return (
    <ButtonBase onClick={onPress} sx={rowLook}>
      <Box component="span" aria-hidden sx={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', bgcolor: ({ palette }) => (color ? (palette.mode === 'dark' ? color.dot : color.color) : palette.text.disabled) }} />
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...(!color && { fontFamily: 'var(--mono)' }) }}>{text}</Box>
      {says && <Box component="span" sx={{ flex: '0 1 auto', maxWidth: '36%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600, color: 'text.secondary' }}>{says}</Box>}
    </ButtonBase>
  );
}
