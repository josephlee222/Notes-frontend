// The two small questions about a module that somebody asked for (AskedFor.jsx): to install it, and to decline it. Whoever opens them sends the
// answer, and throws what the window says then.
import { useId, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormHelperText, OutlinedInput, Typography } from '@mui/material';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import { aboveKeyboard } from '../components/edges';
import { SwitchRow } from '../components/SwitchRow';
import { localized, t } from '../i18n';
import { isEnter } from '../keys';
import { Morph } from '../motion';
import { isQuestion, questionWords } from './installQuestions';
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
  const [changed, setChanged] = useState(null); // another version was installed meanwhile: { code, installed }
  const name = localized(asked, 'name');
  const was = asked.installed?.version;
  const question = changed || (asked.code && { code: asked.code, installed: was });
  const [title, text, yes] = question ? questionWords({ ...question, name, version: asked.version }) : [t('Install {name} {version}?', { name, version: asked.version }), was && t('This takes the place of {name} {version} for everyone who uses it.', { name, version: was }), t('Install')];
  const install = async () => {
    try {
      await onYes({ on: off && on, sure: !!question });
    } catch (e) {
      if (!isQuestion(e) || question) throw e;
      setChanged(e.data);
    }
  };
  return (
    <Question open={open} title={title} yes={yes} onYes={install} onClose={onClose}>
      {text && <Typography color="textSecondary">{text}</Typography>}
      <About info={{ ...asked, name }} />
      {off && (
        <Box sx={{ mt: 2.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <SwitchRow title={t('Switch it on for {name}', { name: asked.by.name })} hint={on ? t('Others can turn it on in Settings') : t('Off for everyone until you change that in Admin › Features')} checked={on} onChange={setOn} />
        </Box>
      )}
    </Question>
  );
}

/** "Decline Water?", with a word to who asked. onYes(that word) */
export function DeclineAsked({ open, asked, onYes, onClose }) {
  const id = useId();
  const [answer, setAnswer] = useState('');
  return (
    <Question open={open} title={t('Decline {name}?', { name: localized(asked, 'name') })} yes={t('Decline')} onYes={() => onYes(answer.trim())} onClose={onClose}>
      <Typography variant="body2" component="label" htmlFor={id} sx={{ display: 'block', mb: 1, fontWeight: 600, color: 'text.secondary' }}>
        {t('A word to {name}', { name: asked.by.name })}
      </Typography>
      <OutlinedInput id={id} value={answer} onChange={(e) => setAnswer(e.target.value)} multiline minRows={2} maxRows={6} fullWidth inputProps={{ maxLength: WORDS_MAX, 'aria-describedby': `${id}-hint` }} sx={{ borderRadius: '12px' }} />
      <FormHelperText id={`${id}-hint`}>{t('They read this. You can leave it empty.')}</FormHelperText>
    </Question>
  );
}
