import { Chip } from '@mui/material';
import Check from '@mui/icons-material/Check';

/** One of several choices of what a list shows, ticked while it is chosen. */
export default function FilterChip({ selected, label, onClick }) {
  return (
    <Chip
      label={label}
      onClick={onClick}
      variant={selected ? 'filled' : 'outlined'}
      icon={selected ? <Check /> : undefined}
      aria-pressed={selected}
      sx={selected ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '& .MuiChip-icon': { color: 'inherit' }, '&:hover': { bgcolor: 'primaryContainer.main' } } : undefined}
    />
  );
}
