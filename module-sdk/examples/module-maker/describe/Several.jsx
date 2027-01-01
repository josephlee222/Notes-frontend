// Some of a few: chips with a check mark on those that are chosen. One stays.
import { Box } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { GroupName, ToggleChip } from '../ui/controls.jsx';

/** options: [{ id, name, sx? }]; value: the ids of those that are on, in the order in which they were chosen. */
export function Several({ label, options, value, onChange, langs = false }) {
  const turn = (id) => {
    if (!value.includes(id)) onChange([...value, id]);
    else if (value.length > 1) onChange(value.filter((one) => one !== id));
  };
  return (
    <Box role="group" aria-label={label} sx={{ mt: 2 }}>
      <GroupName sx={{ mb: 1 }}>{label}</GroupName>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {options.map(({ id, name, sx }) => {
          const on = value.includes(id);
          return <ToggleChip key={id} on={on} icon={on ? CheckRounded : null} lang={langs ? id : undefined} onClick={() => turn(id)} sx={sx}>{name}</ToggleChip>;
        })}
      </Box>
    </Box>
  );
}
