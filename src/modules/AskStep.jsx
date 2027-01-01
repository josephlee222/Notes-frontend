// What the window of a package (PackageOffer.jsx) has for somebody who can't install it: what they asked for before, and the field for what they
// write to the admin.
import { Box, Button, Typography } from '@mui/material';
import LabelledField from '../components/LabelledField';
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

export const WhatFor = ({ value, onChange, readOnly, onSend }) => (
  <LabelledField
    label={t('What is it for?')}
    hint={t('The admin reads this. You can leave it empty.')}
    value={value}
    onChange={onChange}
    onKeyDown={(e) => {
      if (!isEnter(e) || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      onSend();
    }}
    readOnly={readOnly}
    multiline
    minRows={2}
    maxRows={6}
    maxLength={WORDS_MAX}
    sx={{ mt: 2.5 }}
  />
);
