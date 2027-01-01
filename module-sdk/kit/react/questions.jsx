import { useId, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material';
import { isEnter } from '../keys.js';
import { t } from '../texts.js';

/** The dialogs of confirm() and ask(). */
export function Confirming({ open, close, title, text, ok, danger }) {
  const id = useId();
  return (
    <Dialog open={open} onClose={() => close()} fullWidth maxWidth="xs" aria-describedby={text ? id : undefined}>
      <DialogTitle>{title}</DialogTitle>
      {text && (
        <DialogContent>
          <DialogContentText id={id}>{text}</DialogContentText>
        </DialogContent>
      )}
      {/* (Whoever still holds down the key that brought this up hasn't answered it.) */}
      <DialogActions onKeyDown={(e) => e.repeat && e.key === 'Enter' && e.preventDefault()}>
        {/* (Not on what can't be taken back: Enter would be too quick.) */}
        <Button autoFocus={danger} data-focus={danger || undefined} color="inherit" onClick={() => close()}>
          {t('Cancel')}
        </Button>
        <Button autoFocus={!danger} data-focus={!danger || undefined} variant="contained" color={danger ? 'error' : 'primary'} onClick={() => close(true)}>
          {ok}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const inOneLine = (text) => text.replace(/\s+/g, ' ').trim();
const asTyped = (text) => text.trim();

export function Asking({ open, close, title, ok, value = '', taken = [], multiline, clean = multiline ? asTyped : inOneLine, check = () => '', label = t('Name'), helperText, ...field }) {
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
            if (!e.repeat) done();
          }}
          {...field}
          slotProps={{ ...field.slotProps, htmlInput: { 'data-focus': true, ...(!multiline && { maxLength: 60, enterKeyHint: 'done' }), ...field.slotProps?.htmlInput } }}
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
