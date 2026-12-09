import { useState } from 'react';
import { Box, Chip, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import Check from '@mui/icons-material/Check';
import { NOTE_COLORS, noteColor } from '../notes';
import { LABEL_COLORS } from '../labels';
import { ColorDot } from './LabelsSection';

export const NO_FILTERS = { label: null, color: null, checklist: false, image: false, reminder: false };
export const hasFilters = (f) => !!(f.label || f.color || f.checklist || f.image || f.reminder);

const COLOR_LABELS = { red: 'Red', orange: 'Orange', yellow: 'Yellow', amber: 'Amber', green: 'Green', teal: 'Teal', blue: 'Blue', purple: 'Purple', grey: 'Grey', pink: 'Pink' };
const IMG = /!\[[^\]]*]\(([^)\s]+)/g;
export function matchesFilters(n, f, hasLabel) {
  if (f.label && !hasLabel(n, f.label)) return false;
  if (f.color && n.color !== f.color) return false;
  if (f.reminder && !n.reminder_at) return false;
  const text = n.locked ? '' : n.content || '';
  if (f.checklist && !/^\s*[-*+]\s+\[[ xX]\]/m.test(text)) return false;
  if (f.image) {
    IMG.lastIndex = 0;
    let m;
    let found = false;
    while ((m = IMG.exec(text))) if (!/\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i.test(m[1])) found = true;
    if (!found) return false;
  }
  return true;
}

// Filter chips under the search bar, Material 3 style: toggles for checklist, image and reminder,
// and menus for label and colour. The match count sits at the end.
export default function SearchFilters({ value, onChange, labels, labelColors, count, onMenu, hideLabel }) {
  const theme = useTheme();
  const [menu, setMenu] = useState(null);
  const open = (kind) => (e) => {
    setMenu({ kind, el: e.currentTarget });
    onMenu?.(true);
  };
  const close = () => {
    setMenu(null);
    onMenu?.(false);
  };
  const set = (patch) => onChange({ ...value, ...patch });
  const on = (active) => (active ? { '&&, &&:hover, &&.Mui-focusVisible': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderColor: 'transparent' }, '& .MuiChip-icon, & .MuiChip-deleteIcon': { color: 'inherit' } } : {});
  const chip = { flexShrink: 0, height: 32, borderRadius: '8px' };
  const keep = (e) => e.preventDefault(); // keep focus (and the keyboard) in the search field
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
      <Box
        role="group"
        aria-label="Search filters"
        sx={{ display: 'flex', gap: 1, overflowX: 'auto', flex: 1, minWidth: 0, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, px: 0.25, py: 0.25 }}
      >
        {!hideLabel && (
          <Chip
            variant="outlined"
            icon={value.label ? undefined : <LabelOutlined />}
            label={value.label ? value.label.split('/').join(' › ') : 'Label'}
            deleteIcon={<ArrowDropDown />}
            onDelete={open('label')}
            onClick={open('label')}
            onMouseDown={keep}
            aria-haspopup="menu"
            sx={{ ...chip, maxWidth: 220, ...on(!!value.label) }}
          />
        )}
        <Chip
          variant="outlined"
          icon={value.color ? <ColorDot color={noteColor(value.color, theme.palette.mode)} size={14} /> : <PaletteOutlined />}
          label={value.color ? COLOR_LABELS[value.color] || value.color : 'Colour'}
          deleteIcon={<ArrowDropDown />}
          onDelete={open('color')}
          onClick={open('color')}
          onMouseDown={keep}
          aria-haspopup="menu"
          sx={{ ...chip, ...on(!!value.color), '& .MuiChip-icon': { ml: '8px' } }}
        />
        {[
          ['checklist', 'Checklist', <CheckBoxOutlined key="i" />],
          ['image', 'Image', <ImageOutlined key="i" />],
          ['reminder', 'Reminder', <AlarmOutlined key="i" />],
        ].map(([k, label, icon]) => (
          <Chip
            key={k}
            variant="outlined"
            icon={value[k] ? <Check /> : icon}
            label={label}
            aria-pressed={value[k]}
            onClick={() => set({ [k]: !value[k] })}
            onMouseDown={keep}
            sx={{ ...chip, ...on(value[k]) }}
          />
        ))}
      </Box>
      <Typography variant="body2" color="text.secondary" role="status" sx={{ flexShrink: 0, pr: 0.5, fontVariantNumeric: 'tabular-nums' }}>
        {count} {count === 1 ? 'note' : 'notes'}
      </Typography>
      <Menu anchorEl={menu?.el} open={menu?.kind === 'label'} onClose={close} slotProps={{ paper: { sx: { maxHeight: 360, minWidth: 220, borderRadius: '12px' } } }}>
        <MenuItem
          selected={!value.label}
          onClick={() => {
            set({ label: null });
            close();
          }}
        >
          Any label
        </MenuItem>
        {labels.map((n) => (
          <MenuItem
            key={n.key}
            selected={value.label?.toLowerCase() === n.key}
            onClick={() => {
              set({ label: n.path });
              close();
            }}
            sx={{ pl: 2 + n.depth * 2 }}
          >
            <ListItemIcon sx={{ minWidth: 32 }}>{labelColors?.[n.key] && LABEL_COLORS[labelColors[n.key]] ? <ColorDot color={LABEL_COLORS[labelColors[n.key]]} size={12} /> : <LabelOutlined fontSize="small" />}</ListItemIcon>
            <ListItemText primary={n.leaf} />
          </MenuItem>
        ))}
      </Menu>
      <Menu anchorEl={menu?.el} open={menu?.kind === 'color'} onClose={close} slotProps={{ paper: { sx: { minWidth: 180, borderRadius: '12px' } } }}>
        <MenuItem
          selected={!value.color}
          onClick={() => {
            set({ color: null });
            close();
          }}
        >
          Any colour
        </MenuItem>
        {Object.keys(NOTE_COLORS).map((c) => (
          <MenuItem
            key={c}
            selected={value.color === c}
            onClick={() => {
              set({ color: c });
              close();
            }}
          >
            <ListItemIcon sx={{ minWidth: 32 }}>
              <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: noteColor(c, theme.palette.mode), border: 1, borderColor: 'divider' }} />
            </ListItemIcon>
            <ListItemText primary={COLOR_LABELS[c] || c} />
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
