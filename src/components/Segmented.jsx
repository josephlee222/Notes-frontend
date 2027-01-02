import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { t } from '../i18n';
import { DUR, EASE, transition } from '../motion';

// A Material 3 segmented button: one pill, the chosen segment filled.
const groupSx = {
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

/** One of two to four short choices, all in sight. options: [{ id, label: msg('…') }] */
export default function Segmented({ label, options, value, disabled, onChange, sx }) {
  return (
    // (Pressing the chosen one again changes nothing.)
    <ToggleButtonGroup exclusive size="small" fullWidth value={value} disabled={disabled} onChange={(_, v) => v && onChange(v)} aria-label={label} sx={{ ...groupSx, ...sx }}>
      {options.map((o) => (
        <ToggleButton key={o.id} value={o.id}>
          {t(o.label)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
