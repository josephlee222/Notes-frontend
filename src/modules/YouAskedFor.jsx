import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Box, Button, IconButton, Typography } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { dateOnly } from '../format';
import { localized, t } from '../i18n';
import { Asks } from './packageAsks';
import { Quote } from './PackageParts';

const HOW = {
  __proto__: null,
  waiting: (date) => t('Waits for an admin · {date}', { date }),
  installed: (date) => t('Installed · {date}', { date }),
  declined: (date) => t('Declined · {date}', { date }),
};

/**
 * Settings › Features › You asked for: the modules that this person asked an admin to install (see PackageOffer.jsx), and what the admin said.
 *   modules      the person's modules, as in Settings
 *   onTurnOn(m)  switches one on, as its own switch does
 */
export default function YouAskedFor({ modules, onTurnOn }) {
  const { user, updateUser, refreshUser } = useAuth();
  const { toast } = useShell();
  const id = useId();
  const box = useRef(null);
  const [busy, setBusy] = useState(null); // the one that is on its way off the list
  const list = user?.asked || [];

  const takeBack = async (a, i) => {
    setBusy(a.ask);
    let left;
    try {
      left = await Asks.takeBack(a.ask);
    } catch (e) {
      setBusy(null);
      if (e.code !== 'gone') return toast(e.message);
      return refreshUser().catch(() => {}); // (It was done on another device.)
    }
    flushSync(() => {
      setBusy(null);
      updateUser((u) => ({ ...u, asked: left }));
    });
    // Its button is gone: on to the one that is in its place now, or to the heading.
    const rows = box.current?.querySelectorAll('[data-ask]') || [];
    (rows[Math.min(i, rows.length - 1)]?.querySelector('button') || box.current?.querySelector('h3'))?.focus({ preventScroll: true });
  };

  if (!list.length) return null;
  return (
    <Box ref={box} component="section" aria-labelledby={id}>
      <Typography id={id} component="h3" tabIndex={-1} sx={{ fontSize: '0.875rem', lineHeight: '40px', pt: 1, color: 'primary.main', fontWeight: 600, outline: 'none' }}>
        {t('You asked for')}
      </Typography>
      {list.map((a, i) => {
        const m = modules.find((x) => x.id === a.id);
        const waits = a.state === 'waiting';
        const off = busy === a.ask;
        return (
          <Box key={a.ask} role="group" aria-labelledby={`${id}-${i}`} data-ask={a.ask} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 1, minHeight: 60 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography id={`${id}-${i}`} sx={{ overflowWrap: 'anywhere' }}>
                {localized(a, 'name')} {a.version}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                {HOW[a.state]?.(dateOnly(waits ? a.asked_at : a.decided_at))}
              </Typography>
              {a.answer && <Quote sx={{ mt: 0.75 }}>{a.answer}</Quote>}
            </Box>
            {a.state === 'installed' && m && !m.enabled && !m.locked && (
              <Button onClick={() => onTurnOn(m)} disabled={off} sx={{ flex: 'none', px: 1.5 }}>
                {t('Turn on')}
              </Button>
            )}
            {waits ? (
              <Button onClick={() => takeBack(a, i)} disabled={off} sx={{ flex: 'none', px: 1.5, mr: -1.5 }}>
                {t('Take it back')}
              </Button>
            ) : (
              <IconButton onClick={() => takeBack(a, i)} disabled={off} aria-label={t('Remove from the list')} sx={{ flex: 'none', mt: -0.5, mr: -1.5 }}>
                <CloseRounded fontSize="small" />
              </IconButton>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
