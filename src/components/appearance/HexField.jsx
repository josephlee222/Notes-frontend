import { useEffect, useId, useRef, useState } from 'react';
import { Box, TextField, Typography } from '@mui/material';
import { t } from '../../i18n';
import { isEnter } from '../../keys';
import { findHex, readHex, unfinished } from './customColor';

const PAUSE = 800; // ms without typing: #18c may be all of it, or the start of a longer code

/** The colour as a code, to read, copy, type or paste. */
export default function HexField({ hex, onChange }) {
  const id = useId();
  // What was typed, as long as the colour is the one that it was for: { text, hex, wrong }.
  const [typed, setTyped] = useState(null);
  const now = typed?.hex === hex ? typed : null;
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const take = (text, code) => {
    setTyped({ text, hex: code });
    onChange(code);
  };
  const check = (text) => {
    clearTimeout(timer.current);
    const code = readHex(text);
    if (code) take(text, code);
    else setTyped({ text, hex, wrong: true });
  };
  const type = (text) => {
    clearTimeout(timer.current);
    if (readHex(text) ? text.trim().length >= 6 : !unfinished(text)) return check(text);
    setTyped({ text, hex });
    if (readHex(text)) timer.current = setTimeout(check, PAUSE, text); // (nobody is told that it is wrong while it is being typed)
  };
  // Left empty, or with a code: the field shows the colour as it is.
  const leave = () => {
    if (!now) return;
    check(now.text);
    if (!now.text.trim() || readHex(now.text)) setTyped(null);
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mt: 1 }}>
      <Typography component="label" htmlFor={id} variant="body2" color="textSecondary" sx={{ flex: 1, minWidth: 0, pt: 1.75 }}>
        {t('Hex code')}
      </Typography>
      <TextField
        id={id}
        size="small"
        value={now ? now.text : hex.toUpperCase()}
        error={!!now?.wrong}
        helperText={now?.wrong ? t('Invalid code') : undefined}
        onChange={(e) => type(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={leave}
        onKeyDown={(e) => isEnter(e) && now && check(now.text)}
        onPaste={(e) => {
          const code = findHex(e.clipboardData.getData('text'));
          if (!code) return;
          e.preventDefault();
          clearTimeout(timer.current);
          take(code.toUpperCase(), code);
        }}
        slotProps={{
          htmlInput: { spellCheck: false, autoComplete: 'off', autoCapitalize: 'characters', autoCorrect: 'off', sx: { textAlign: 'center', px: 1 } },
          input: { sx: { borderRadius: '12px', minHeight: 48 } },
          formHelperText: { sx: { position: 'absolute', top: '100%', right: 0, mx: 1, whiteSpace: 'nowrap' } }, // (there is room, so the page stays as it is)
        }}
        sx={{ width: '7.25rem' }}
      />
    </Box>
  );
}
