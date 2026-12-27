import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Chip, IconButton, InputBase, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Popover, Typography } from '@mui/material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { useTheme } from '@mui/material/styles';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import Check from '@mui/icons-material/Check';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import { NOTE_COLORS, noteColor } from '../notes';
import { ancestorsOf, flatten, LABEL_COLORS, labelFinder, useLabelPrefs, useLabelTree } from '../labels';
import { ColorDot } from './LabelsSection';
import { chevronTransition, foldProps, toggleFold } from '../motion';
import { useModule } from '../modules/useModules';
import { msg, num, t, tn } from '../i18n';

const COLOR_LABELS = {
  red: msg('Red'),
  orange: msg('Orange'),
  yellow: msg('Yellow'),
  amber: msg('Amber'),
  green: msg('Green'),
  teal: msg('Teal'),
  blue: msg('Blue'),
  purple: msg('Purple'),
  grey: msg('Grey'),
  pink: msg('Pink'),
};

// Filter chips under the search bar, Material 3 style: toggles for checklist, image and reminder,
// and menus for label and colour. The match count sits at the end.
// The label filter's menu: the same tree as the drawer, with colours and a find box. Its numbers are of what the search
// found (without the label filter itself), so they say what choosing the label will show.
function LabelTree({ notes, found, value, onPick }) {
  const colors = useLabelPrefs('colors');
  const sort = useLabelPrefs('sort');
  const counts = useMemo(() => {
    const ids = new Set(found.map((n) => n.id));
    return (n) => ids.has(n.id);
  }, [found]);
  const tree = useLabelTree(notes, undefined, counts);
  const [q, setQ] = useState('');
  const [openKeys, setOpenKeys] = useState(() => new Set(ancestorsOf(value?.toLowerCase())));
  const query = q.trim();
  const keep = useMemo(() => {
    if (!query) return null;
    const k = new Set();
    const finds = labelFinder(query);
    for (const n of tree.byKey.values()) if (finds(n.key)) [n.key, ...ancestorsOf(n.key)].forEach((x) => k.add(x));
    return k;
  }, [tree, query]);
  const rows = flatten(tree.roots, sort, (n) => (keep ? true : openKeys.has(n.key))).filter((n) => !keep || keep.has(n.key));
  const flip = (key) => {
    const n = new Set(openKeys);
    if (n.has(key)) n.delete(key);
    else n.add(key);
    toggleFold(key, n.has(key), () => setOpenKeys(n));
  };
  return (
    <>
      <Box sx={{ m: 1, px: 1.5, minHeight: 40, flexShrink: 0, borderRadius: '20px', border: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1, '&:focus-within': { borderColor: 'primary.main' } }}>
        <SearchRounded sx={{ fontSize: 20, color: 'text.secondary' }} />
        <InputBase autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Find a label')} sx={{ flex: 1, fontSize: '0.875rem' }} inputProps={{ 'aria-label': t('Find a label') }} />
      </Box>
      <Box role="group" aria-label={t('Labels')} sx={{ overflowY: 'auto', px: 0.5, pb: 1 }}>
        <ListItemButton selected={!value} aria-pressed={!value} onClick={() => onPick(null)} sx={{ borderRadius: '20px', minHeight: 40, pl: 5 }}>
          <ListItemText primary={t('Any label')} />
        </ListItemButton>
        {rows.map((n) => {
          const own = LABEL_COLORS[colors[n.key]];
          const isOpen = keep ? true : openKeys.has(n.key);
          return (
            <Box key={n.key} {...foldProps(n.key)} sx={{ position: 'relative' }}>
              <ListItemButton
                selected={value?.toLowerCase() === n.key}
                aria-pressed={value?.toLowerCase() === n.key}
                onClick={() => onPick(n.path)}
                title={n.path.split('/').join(' › ')}
                sx={{ borderRadius: '20px', minHeight: 40, py: 0.25, pl: 4.5 + n.depth * 1.75, pr: 1.5, gap: 1 }}
              >
                <Box sx={{ width: 20, display: 'flex', justifyContent: 'center', flexShrink: 0, color: 'text.secondary' }}>
                  {own ? <ColorDot color={own} size={12} /> : <LabelOutlined sx={{ fontSize: 18 }} />}
                </Box>
                <ListItemText primary={n.leaf} sx={{ my: 0, minWidth: 0 }} slotProps={{ primary: { noWrap: true } }} />
                <Typography variant="caption" color="textSecondary" sx={{ ml: 1 }}>
                  {num(n.total || '')}
                </Typography>
              </ListItemButton>
              {n.children.length > 0 && !keep && (
                <IconButton
                  size="small"
                  aria-label={isOpen ? t('Collapse {name}', { name: n.leaf }) : t('Expand {name}', { name: n.leaf })}
                  aria-expanded={isOpen}
                  onClick={() => flip(n.key)}
                  sx={{ position: 'absolute', top: 0, bottom: 0, my: 'auto', left: 4 + n.depth * 14, color: 'text.secondary' }}
                >
                  <ChevronRight sx={{ fontSize: 20, transform: isOpen ? 'rotate(90deg)' : 'none', transition: chevronTransition }} />
                </IconButton>
              )}
            </Box>
          );
        })}
        {!rows.length && (
          <Typography variant="body2" color="textSecondary" sx={{ px: 2, py: 1.5 }}>
            {query ? t('No labels match.') : t('No labels yet.')}
          </Typography>
        )}
      </Box>
    </>
  );
}

/** notes: all of them; found: the ones the search finds, without the label filter. */
export default function SearchFilters({ value, onChange, notes, found, count, onMenu, hideLabel }) {
  const theme = useTheme();
  const reminders = useModule('reminders');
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
  const chip = { flexShrink: 0 };
  const keep = (e) => e.preventDefault(); // keep focus (and the keyboard) in the search field
  // The chips scroll sideways on narrow screens; the right edge fades while there are more.
  const rowRef = useRef(null);
  const [fade, setFade] = useState(false);
  const check = useCallback(() => {
    const el = rowRef.current;
    if (el) setFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  useEffect(() => {
    check();
    const ro = new ResizeObserver(check);
    if (rowRef.current) ro.observe(rowRef.current);
    return () => ro.disconnect();
  }, [check]);
  return (
    // Phones put the count on its own line under the chips; wider screens keep it at the end of the row.
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: { xs: 'wrap', sm: 'nowrap' }, columnGap: 1, rowGap: 0.75, mb: 1.5, '#list-pane &': { flexWrap: 'wrap' } }}>
      <Box
        ref={rowRef}
        onScroll={check}
        role="group"
        aria-label={t('Search filters')}
        sx={{
          display: 'flex',
          gap: 1,
          overflowX: 'auto',
          flex: { xs: '1 1 100%', sm: 1 },
          '#list-pane &': { flex: '1 1 100%' },
          minWidth: 0,
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          px: 0.25,
          py: 0.25,
          '& > :last-child': { mr: 3 },
          ...(fade && { maskImage: 'linear-gradient(to right, #000 calc(100% - 40px), transparent)', WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 40px), transparent)' }),
        }}
      >
        {!hideLabel && (
          <Chip
            variant="outlined"
            icon={value.label ? undefined : <LabelOutlined />}
            label={value.label ? value.label.split('/').join(' › ') : t('Label')}
            deleteIcon={<ArrowDropDown />}
            onDelete={open('label')}
            onClick={open('label')}
            onMouseDown={keep}
            aria-haspopup="dialog"
            sx={{ ...chip, maxWidth: 220, ...on(!!value.label) }}
          />
        )}
        <Chip
          variant="outlined"
          icon={value.color ? <ColorDot color={noteColor(value.color, theme.palette.mode)} size={14} /> : <PaletteOutlined />}
          label={value.color ? t(COLOR_LABELS[value.color] || value.color) : t('Colour')}
          deleteIcon={<ArrowDropDown />}
          onDelete={open('color')}
          onClick={open('color')}
          onMouseDown={keep}
          aria-haspopup="menu"
          sx={{ ...chip, ...on(!!value.color), '& .MuiChip-icon': { ml: '8px' } }}
        />
        {[
          ['checklist', t('Checklist'), <CheckBoxOutlined key="i" />],
          ['todo', t('Open tasks'), <TaskAltRounded key="i" />],
          ['image', t('Image'), <ImageOutlined key="i" />],
          ['files', t('Files'), <AttachFileRounded key="i" sx={{ transform: 'rotate(45deg)' }} />],
          reminders && ['reminder', t('Reminder'), <AlarmOutlined key="i" />],
        ].filter(Boolean).map(([k, label, icon]) => (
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
      <Typography variant="body2" color="textSecondary" role="status" sx={{ flexShrink: 0, px: 0.5, fontVariantNumeric: 'tabular-nums' }}>
        {tn(count, '{n} note', '{n} notes')}
      </Typography>
      <Popover
        anchorEl={menu?.el}
        open={menu?.kind === 'label'}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { 'aria-label': t('Filter by label'), sx: { width: 300, maxWidth: 'calc(100vw - 24px)', maxHeight: 420, borderRadius: '16px', display: 'flex', flexDirection: 'column' } } }}
      >
        <LabelTree
          notes={notes}
          found={found}
          value={value.label}
          onPick={(label) => {
            set({ label });
            close();
          }}
        />
      </Popover>
      <Menu anchorEl={menu?.el} open={menu?.kind === 'color'} onClose={close} slotProps={{ paper: { sx: { minWidth: 180, borderRadius: '12px' } } }}>
        <MenuItem
          selected={!value.color}
          onClick={() => {
            set({ color: null });
            close();
          }}
        >
          {t('Any colour')}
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
              <Box className="own-colour" sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: noteColor(c, theme.palette.mode), border: 1, borderColor: 'divider' }} />
            </ListItemIcon>
            <ListItemText primary={t(COLOR_LABELS[c] || c)} />
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
