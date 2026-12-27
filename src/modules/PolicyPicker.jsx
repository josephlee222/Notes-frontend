import { ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { msg, t } from '../i18n';
import { DUR, EASE, transition } from '../motion';

const POLICIES = [
  { id: 'off', label: msg('Off'), help: msg('Hidden for everyone. Nobody can turn it on.') },
  { id: 'available', label: msg('Available'), help: msg('Off until each person turns it on in Settings › Features.') },
  { id: 'default_on', label: msg('On'), help: msg('On for everyone. Each person can turn it off.') },
  { id: 'always_on', label: msg('Always on'), help: msg('On for everyone. Nobody can turn it off.') },
];

const groupSx = {
  mt: 1.5,
  // A Material 3 segmented button: one pill, the chosen segment filled.
  borderRadius: '99px',
  '& .MuiToggleButton-root': {
    textTransform: 'none',
    py: 0.625,
    textWrap: 'balance', // (Chinese on a small phone: 一律 / 開啟, not 一律開 / 啟)
    fontWeight: 500,
    color: 'text.primary',
    borderColor: 'divider',
    transition: transition(['background-color', 'color'], DUR.short4, EASE.standard),
  },
  '& .MuiToggleButtonGroup-firstButton': { borderRadius: '99px 0 0 99px' },
  '& .MuiToggleButtonGroup-lastButton': { borderRadius: '0 99px 99px 0' },
  '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': {
    bgcolor: 'primaryContainer.main',
    color: 'primaryContainer.contrastText',
  },
};

/** Admin › Features: the segmented Off / Available / On / Always on control for one module, with what it means. */
export default function PolicyPicker({ policy, name, disabled, onChange }) {
  const current = POLICIES.find((p) => p.id === policy) || POLICIES[2];
  return (
    <>
      <ToggleButtonGroup exclusive size="small" fullWidth value={policy} disabled={disabled} onChange={(_, v) => onChange(v)} aria-label={t('{name} for everyone', { name })} sx={groupSx}>
        {POLICIES.map((p) => (
          <ToggleButton key={p.id} value={p.id}>
            {t(p.label)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.75 }} aria-live="polite">
        {t(current.help)}
      </Typography>
    </>
  );
}
