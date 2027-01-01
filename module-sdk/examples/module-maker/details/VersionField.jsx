// The version, and the three ways on from the last one.
import { useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { t } from 'notes-kit/react';
import { Labelled, TextInput } from '../ui/controls.jsx';
import { stepsFrom } from './version.js';

/** base: the version that the next ones are counted from: the one that was packed last. note: a line under it. */
export function VersionField({ value, onChange, base, error, note, label = t('Version'), help, sx }) {
  // Without one they are counted from the version that was there first: a press must not change what the buttons say under the finger.
  const [first, setFirst] = useState(value);
  if (!base && first !== value && !stepsFrom(first).some((step) => step.version === value)) setFirst(value);
  return (
    <Box sx={sx}>
      <Labelled label={label} help={help}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'stretch' }}>
          <TextInput value={value} onChange={(text) => onChange(text.trim())} error={!!error} mono inputProps={{ 'aria-label': label, 'data-field': 'version', inputMode: 'text', maxLength: 40, spellCheck: false }} sx={{ width: { xs: '100%', sm: '6.5rem' }, '& .MuiOutlinedInput-root': { height: '100%', minHeight: 48 } }} />
          <Box role="group" aria-label={t('Next version')} sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(5.5rem, 1fr))', gap: 1, flex: '1 1 300px' }}>
            {stepsFrom(base || first).map((step) => {
              const on = step.version === value;
              return (
                <ButtonBase
                  key={step.id}
                  aria-pressed={on}
                  title={t(step.about)}
                  onClick={() => onChange(step.version)}
                  sx={{
                    ...{ flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', px: { xs: 1, sm: 1.25 }, py: 0.75, minHeight: 48, borderRadius: '12px', border: 1, textAlign: 'left', minWidth: 0, transition: 'background-color 200ms' },
                    ...(on ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' } : { bgcolor: 'background.paper', borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }),
                  }}
                >
                  <Typography component="span" sx={{ fontFamily: 'var(--mono)', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.4 }}>{step.version}</Typography>
                  <Typography component="span" variant="caption" sx={{ lineHeight: 1.3, opacity: 0.8 }}>{t(step.name)}</Typography>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      </Labelled>
      {(error || note) && (
        <Typography variant="caption" color={error ? 'error' : 'textSecondary'} component="div" role={error ? 'alert' : undefined} sx={{ mt: 0.75 }}>
          {error || note}
        </Typography>
      )}
    </Box>
  );
}
