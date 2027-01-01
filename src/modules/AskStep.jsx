// What the window of a package (PackageOffer.jsx) has for somebody who can't install it: what they asked for before, and the field for what they
// write to the admin.
import { useId } from 'react';
import { Box, Button, FormHelperText, OutlinedInput, Typography } from '@mui/material';
import { t } from '../i18n';
import { isEnter } from '../keys';
import { WORDS_MAX } from './packageAsks';
import { Quote } from './PackageParts';

/** stands: see standing() in packageAsks.js. */
export function Standing({ id, stands, busy, onTakeBack }) {
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography id={id} variant="body2" color="textSecondary">
        {stands.text}
      </Typography>
      {stands.quote && <Quote sx={{ mt: 1 }}>{stands.quote}</Quote>}
      {stands.back && (
        <Button size="small" onClick={onTakeBack} disabled={busy} sx={{ ml: -1.25, px: 1.25 }}>
          {t('Take it back')}
        </Button>
      )}
    </Box>
  );
}

export function WhatFor({ value, onChange, readOnly, onSend }) {
  const id = useId();
  return (
    <Box sx={{ mt: 2.5 }}>
      <Typography variant="body2" component="label" htmlFor={id} sx={{ display: 'block', mb: 1, fontWeight: 600, color: 'text.secondary' }}>
        {t('What is it for?')}
      </Typography>
      <OutlinedInput
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!isEnter(e) || !(e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          onSend();
        }}
        readOnly={readOnly}
        multiline
        minRows={2}
        maxRows={6}
        fullWidth
        inputProps={{ maxLength: WORDS_MAX, 'aria-describedby': `${id}-hint` }}
        sx={{ borderRadius: '12px' }}
      />
      <FormHelperText id={`${id}-hint`}>{t('The admin reads this. You can leave it empty.')}</FormHelperText>
    </Box>
  );
}
