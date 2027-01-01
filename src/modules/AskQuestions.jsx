// The two small questions about a module that somebody asked for (AskedFor.jsx): to install it, and to decline it. Whoever opens them sends the
// answer, and throws what the window says then.
import { useId, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { aboveKeyboard } from '../components/edges';
import LabelledField from '../components/LabelledField';
import { SwitchRow } from '../components/SwitchRow';
import { localized, t } from '../i18n';
import { isEnter } from '../keys';
import { Morph } from '../motion';
import { isQuestion, questionWords, renamed } from './installQuestions';
import { WORDS_MAX } from './packageAsks';
import { About, Line } from './PackageParts';

function Question({ open, title, yes, onYes, onClose, children }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const go = async () => {
    if (busy || !open) return; // (The second click of a double one.)
    setBusy(true);
    setProblem('');
    await onYes().catch((e) => setProblem(e.message));
    setBusy(false);
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="sm" sx={aboveKeyboard} aria-labelledby={id} aria-busy={busy}>
      <DialogTitle id={id} sx={{ overflowWrap: 'anywhere' }}>
        {title}
      </DialogTitle>
      <DialogContent>
        <Morph
          on={problem}
          onKeyDown={(e) => {
            if (!isEnter(e) || !(e.ctrlKey || e.metaKey)) return;
            e.preventDefault();
            go();
          }}
        >
          {children}
          {problem && (
            <Box role="alert">
              <Line tone="error" Icon={ErrorOutlineRounded}>
                {problem}
              </Line>
            </Box>
          )}
        </Morph>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose} disabled={busy}>
          {t('Cancel')}
        </Button>
        {/* (It keeps the focus meanwhile.) */}
        <Button variant="contained" onClick={go} aria-disabled={busy} startIcon={busy ? <CircularProgress size={18} color="inherit" /> : null}>
          {yes}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * "Install Water 1.2.0?", with all that it may do.
 *   asked           one of Asks.waiting()
 *   off             nobody has it yet: it is new, or off for everyone. Then it can be switched on for who asked.
 *   onYes({ on, sure })
 */
export function InstallAsked({ open, asked, off, onYes, onClose }) {
  const [on, setOn] = useState(true);
  const [changed, setChanged] = useState(null); // another version was installed meanwhile: { code, runs }
  const now = { ...asked, name: localized(asked, 'name'), ...(changed && { code: changed.code, installed: changed.runs }) };
  const { name, version, code, installed: was } = now;
  const [title, text, yes] = code
    ? questionWords({ code, name, version, installed: was.version })
    : [t('Install {name} {version}?', { name, version }), was && !renamed(now) && t('Replaces {name} {version} for everyone.', { name, version: was.version }), t('Install')];
  const install = async () => {
    try {
      await onYes({ on: off && on, sure: !!code });
    } catch (e) {
      if (!isQuestion(e) || code) throw e;
      setChanged(e.data);
    }
  };
  return (
    <Question open={open} title={title} yes={yes} onYes={install} onClose={onClose}>
      {text && <Typography color="textSecondary">{text}</Typography>}
      <About info={now} />
      {off && (
        <Box sx={{ mt: 2.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <SwitchRow title={t('Turn on for {name}', { name: asked.by.name })} hint={on ? t('Others can turn it on in Settings') : t('Off for everyone until you change that in Admin › Features')} checked={on} onChange={setOn} />
        </Box>
      )}
    </Question>
  );
}

/** "Decline Water?", with a word to who asked. onYes(that word) */
export function DeclineAsked({ open, asked, onYes, onClose }) {
  const [answer, setAnswer] = useState('');
  return (
    <Question open={open} title={t('Decline {name}?', { name: localized(asked, 'name') })} yes={t('Decline')} onYes={() => onYes(answer.trim())} onClose={onClose}>
      <LabelledField label={t('Message to {name} (optional)', { name: asked.by.name })} value={answer} onChange={setAnswer} multiline minRows={2} maxRows={6} maxLength={WORDS_MAX} />
    </Question>
  );
}
