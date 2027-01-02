import { Typography } from '@mui/material';
import Segmented from '../components/Segmented';
import { msg, t } from '../i18n';

const POLICIES = [
  { id: 'off', label: msg('Off'), help: msg("Hidden. Users can't turn it on.") },
  { id: 'available', label: msg('Available'), help: msg('Off by default. Users can turn it on in Settings.') },
  { id: 'default_on', label: msg('On'), help: msg('On by default. Users can turn it off.') },
  { id: 'always_on', label: msg('Always on'), help: msg("On. Users can't turn it off.") },
];

// (In rem: a phone with the largest text. Four words in OpenDyslexic don't fit in its full size.)
const NARROW = { '@container (max-width: 15rem)': { px: 0.25, fontSize: 'min(0.8125rem, 16px)' } };

/** Admin › Features: the segmented Off / Available / On / Always on control for one module, with what it means. */
export default function PolicyPicker({ policy, name, disabled, onChange }) {
  const current = POLICIES.find((p) => p.id === policy) || POLICIES[2];
  return (
    <>
      <Segmented label={t('Availability of {name}', { name })} options={POLICIES} value={policy} disabled={disabled} onChange={onChange} sx={{ mt: 1.5, containerType: 'inline-size', '& button': NARROW }} />
      <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.75 }} aria-live="polite">
        {t(current.help)}
      </Typography>
    </>
  );
}
