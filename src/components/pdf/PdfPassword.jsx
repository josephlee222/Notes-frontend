import { useEffect, useRef, useState } from 'react';
import { Box, Button, TextField, Typography } from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { t } from '../../i18n';

/** Asks for the password of a PDF. ask: see onPassword in pdfDoc.js; a new one comes when the password was wrong. */
export default function PdfPassword({ ask }) {
  const [password, setPassword] = useState('');
  const [tried, setTried] = useState(null); // the question that this password answered
  const field = useRef(null);
  const wrong = ask.wrong && tried !== ask;
  useEffect(() => field.current.select(), [ask]);
  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!password || tried === ask) return;
        setTried(ask);
        ask.give(password);
      }}
      sx={{ maxWidth: 360, mx: 'auto', mt: 'min(8vh, 64px)', p: 3, display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'stretch', textAlign: 'center', bgcolor: 'background.paper', borderRadius: '28px' }}
    >
      <LockOutlined sx={{ fontSize: 40, mx: 'auto', color: 'primary.main' }} />
      <Typography>{t('This PDF needs a password')}</Typography>
      <TextField
        inputRef={field}
        type="password"
        label={t('Password')}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoFocus
        autoComplete="off"
        error={wrong}
        helperText={wrong ? t("That isn't the right password. Try again.") : ' '}
        slotProps={{ formHelperText: { role: 'alert' } }}
      />
      <Button type="submit" variant="contained" disabled={!password || tried === ask}>
        {t('Open')}
      </Button>
    </Box>
  );
}
