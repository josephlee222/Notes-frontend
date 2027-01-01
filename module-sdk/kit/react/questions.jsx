import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material';
import { isEnter } from '../keys.js';
import { t } from '../texts.js';

/** The dialogs of confirm() and ask(). */
export function Confirming({ open, close, title, text, ok, danger }) {
  return (
    <Dialog open={open} onClose={() => close()} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      {text && (
        <DialogContent>
          <DialogContentText>{text}</DialogContentText>
        </DialogContent>
      )}
      <DialogActions>
        {/* (Not on what can't be taken back: Enter would be too quick.) */}
        <Button autoFocus={danger} color="inherit" onClick={() => close()}>
          {t('Cancel')}
        </Button>
        <Button autoFocus={!danger} variant="contained" color={danger ? 'error' : 'primary'} onClick={() => close(true)}>
          {ok}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const tidy = (text) => text.replace(/\s+/g, ' ').trim();

export function Asking({ open, close, title, ok, value = '', taken = [], clean = tidy, check = () => '', label = t('Name'), helperText, multiline, ...field }) {
  const [text, setText] = useState(value);
  const made = clean(text);
  const wrong = !made ? '' : made !== value && taken.some((name) => name.toLowerCase() === made.toLowerCase()) ? t('There is one with this name already') : check(made);
  const fine = !!made && !wrong;
  const done = () => fine && close(made);
  return (
    <Dialog open={open} onClose={() => close()} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          autoComplete="off"
          label={label}
          value={text}
          multiline={multiline}
          error={!!wrong}
          helperText={wrong || helperText}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (!isEnter(e) || (multiline && !(e.ctrlKey || e.metaKey))) return;
            e.preventDefault();
            done();
          }}
          {...field}
          slotProps={{ ...field.slotProps, htmlInput: { maxLength: 60, enterKeyHint: multiline ? undefined : 'done', ...field.slotProps?.htmlInput } }}
        />
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={() => close()}>
          {t('Cancel')}
        </Button>
        <Button variant="contained" disabled={!fine} onClick={done}>
          {ok}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
