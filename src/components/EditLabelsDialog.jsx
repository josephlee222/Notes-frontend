import { useMemo, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import Close from '@mui/icons-material/Close';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SortRounded from '@mui/icons-material/SortRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import Check from '@mui/icons-material/Check';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import DriveFileMoveOutlined from '@mui/icons-material/DriveFileMoveOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { addLabel, getExtraLabels, labelKey, LABEL_MAX, setExtraLabels, typedLabel } from '../notes';
import { deleteLabel, renameLabel } from '../labelChanges';
import { useNotes } from '../hooks';
import { buildLabelTree, flatten, LABEL_COLORS, isPinned, moveLabelPrefs, removeLabelPrefs, setLabelPrefs, togglePin, useLabelPrefs } from '../labels';
import { ColorDot, LabelMenu } from './LabelsSection';
import { useShell } from './shell';
import { chevronTransition, foldProps, toggleFold } from '../motion';
import { isEnter, isEscape } from '../keys';
import { msg, num, t, tn } from '../i18n';

const INDENT = 14; // px per level, as in the sidebar
const SORTS = [
  ['az', msg('A to Z')],
  ['used', msg('Most used')],
  ['recent', msg('Recently used')],
];

// Rename a label to a new place, carrying its pins and colours along. done: said when it's done.
async function moveLabel(from, to, toast, done) {
  if (!(await renameLabel(from, to))) {
    toast(t('That name is too long: labels can have up to {n} characters, with everything they are nested under', { n: num(LABEL_MAX) }));
    return;
  }
  moveLabelPrefs(from, to);
  toast(done);
}

function Row({ node, all, dragging, setDragging, dragRef, onMoveTo, open, onToggle }) {
  const { toast } = useShell();
  const prefs = useLabelPrefs();
  const [value, setValue] = useState(node.path);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [menu, setMenu] = useState(null);
  const [colorMenu, setColorMenu] = useState(null);
  const [over, setOver] = useState(false);
  const pinned = isPinned(node.path, prefs);
  const color = LABEL_COLORS[prefs.colors?.[node.key]] || null;
  const save = async () => {
    const v = typedLabel(value).trim().replace(/\s*\/\s*/g, '/').replace(/^\/+|\/+$/g, '');
    setEditing(false);
    if (!v || v === node.path || value === node.path) {
      setValue(node.path);
      return;
    }
    const merging = all.some((o) => o.key === labelKey(v) && o.key !== node.key);
    await moveLabel(node.path, v, toast, merging ? t('Merged into {label}', { label: v.split('/').join(' › ') }) : t('Label renamed'));
  };
  const startEdit = () => {
    setValue(node.path);
    setEditing(true);
  };
  // Dropping one label on another nests it there.
  const canDrop = () => {
    const d = dragRef.current;
    return d && d.key !== node.key && !node.key.startsWith(`${d.key}/`) && d.parent?.key !== node.key;
  };
  return (
    <Box
      component="li"
      {...foldProps(node.key)}
      onDragOver={(e) => {
        if (!canDrop()) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setOver(false);
        if (!canDrop()) return;
        const from = dragRef.current;
        dragRef.current = null;
        setDragging(null);
        await moveLabel(from.path, `${node.path}/${from.leaf}`, toast, t('Moved into {label}', { label: node.path.split('/').join(' › ') }));
      }}
      sx={{
        position: 'relative',
        listStyle: 'none',
        display: 'flex',
        alignItems: 'center',
        minHeight: 48,
        pl: 0.5 + node.depth * (INDENT / 8),
        pr: 0.5,
        borderRadius: '24px',
        outline: over ? '2px solid' : 'none',
        outlineColor: 'primary.main',
        bgcolor: over ? 'primaryContainer.main' : 'transparent',
        opacity: dragging?.key === node.key ? 0.5 : 1,
        '&:hover .drag-handle': { opacity: 1 },
      }}
    >
      {/* Thin guide lines, as in the sidebar. */}
      {Array.from({ length: node.depth }, (_, d) => (
        <Box key={d} aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: 4 + 16 + d * INDENT, width: '1px', bgcolor: 'divider' }} />
      ))}
      <Box sx={{ width: 32, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
        {node.children.length > 0 && (
          <IconButton size="small" aria-label={t(open ? 'Collapse {name}' : 'Expand {name}', { name: node.leaf })} aria-expanded={open} onClick={() => onToggle(node)} sx={{ minWidth: 32, minHeight: 32, color: 'text.secondary' }}>
            <ChevronRight sx={{ fontSize: 20, transform: open ? 'rotate(90deg)' : 'none', transition: chevronTransition }} />
          </IconButton>
        )}
      </Box>
      <Box
        className="drag-handle"
        draggable={!editing}
        title={t('Drag onto another label to nest it')}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', node.path);
          const li = e.currentTarget.closest('li');
          if (li) e.dataTransfer.setDragImage(li, 24, 24);
          dragRef.current = node;
          setDragging(node);
        }}
        onDragEnd={() => {
          dragRef.current = null;
          setDragging(null);
        }}
        sx={{ width: 28, flexShrink: 0, alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: editing ? 'auto' : 'grab', color: color || 'text.secondary' }}
      >
        {color ? <ColorDot color={color} size={12} /> : <LabelOutlined sx={{ fontSize: 20 }} />}
      </Box>
      {editing ? (
        <InputBase
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (isEnter(e)) save();
            if (isEscape(e)) {
              e.stopPropagation();
              setValue(node.path);
              setEditing(false);
            }
          }}
          onBlur={(e) => !e.relatedTarget?.closest?.('[data-label-action]') && save()}
          sx={{ flex: 1, minWidth: 0, ml: 1, borderBottom: 2, borderColor: 'primary.main' }}
          inputProps={{ 'aria-label': t('Rename {name}', { name: node.path }), maxLength: LABEL_MAX }}
        />
      ) : (
        <ButtonBase
          onClick={startEdit}
          aria-label={t('Label {name}, rename', { name: node.path })}
          sx={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'flex-start', textAlign: 'left', borderRadius: '8px', px: 1, gap: 1 }}
        >
          <Typography component="span" sx={{ flex: 1, minWidth: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere', lineHeight: 1.3 }}>
            {node.leaf}
          </Typography>
          {pinned && <PushPin aria-label={t('Pinned', { ctx: 'label' })} sx={{ fontSize: 16, color: 'primary.dark', flexShrink: 0 }} />}
          {node.total > 0 && (
            <Typography component="span" variant="caption" color="text.secondary" sx={{ flexShrink: 0, minWidth: 16, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {num(node.total)}
            </Typography>
          )}
        </ButtonBase>
      )}
      {editing ? (
        <>
          <Tooltip title={t('Delete label')}>
            <IconButton data-label-action aria-label={t('Delete {name}', { name: node.path })} onMouseDown={(e) => e.preventDefault()} onClick={() => setConfirm(true)}>
              <DeleteOutlined />
            </IconButton>
          </Tooltip>
          <IconButton data-label-action aria-label={t('Save label')} onClick={save} sx={{ color: 'primary.dark' }}>
            <Check />
          </IconButton>
        </>
      ) : (
        <IconButton aria-label={t('More for {name}', { name: node.path })} onClick={(e) => setMenu(e.currentTarget)} sx={{ color: 'text.secondary' }}>
          <MoreVert />
        </IconButton>
      )}
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)} slotProps={{ list: { dense: true } }}>
        <MenuItem
          onClick={() => {
            setMenu(null);
            startEdit();
          }}
        >
          <ListItemIcon>
            <EditOutlined fontSize="small" />
          </ListItemIcon>
          {t('Rename')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenu(null);
            togglePin(node.path);
          }}
        >
          <ListItemIcon>{pinned ? <PushPin fontSize="small" /> : <PushPinOutlined fontSize="small" />}</ListItemIcon>
          {pinned ? t('Unpin from sidebar') : t('Pin to sidebar')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setColorMenu(menu);
            setMenu(null);
          }}
        >
          <ListItemIcon>
            <PaletteOutlined fontSize="small" />
          </ListItemIcon>
          {t('Colour')}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenu(null);
            onMoveTo(node);
          }}
        >
          <ListItemIcon>
            <DriveFileMoveOutlined fontSize="small" />
          </ListItemIcon>
          {t('Move to…')}
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            setMenu(null);
            setConfirm(true);
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <DeleteOutlined fontSize="small" />
          </ListItemIcon>
          {t('Delete')}
        </MenuItem>
      </Menu>
      <LabelMenu anchor={colorMenu} path={node.path} onClose={() => setColorMenu(null)} colorsOnly />
      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>{t('Delete the label "{name}"?', { name: node.path.split('/').join(' › ') })}</DialogTitle>
        <Box sx={{ px: 3 }}>
          <Typography color="text.secondary">
            {node.children.length
              ? tn(
                  node.own,
                  'It is removed from one note. The notes themselves stay, and labels nested in it are kept.',
                  'It is removed from {n} notes. The notes themselves stay, and labels nested in it are kept.',
                )
              : tn(node.own, 'It is removed from one note. The notes themselves stay.', 'It is removed from {n} notes. The notes themselves stay.')}
          </Typography>
        </Box>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(false)}>
            {t('Cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              setConfirm(false);
              setEditing(false);
              await deleteLabel(node.path);
              removeLabelPrefs(node.path);
              toast(t('Label deleted'));
            }}
          >
            {t('Delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// Pick a new parent for a label: the touch-friendly way to nest or un-nest.
function MoveDialog({ node, rows, onClose }) {
  const { toast } = useShell();
  const [q, setQ] = useState('');
  if (!node) return null;
  const targets = rows.filter((r) => r.key !== node.key && !r.key.startsWith(`${node.key}/`) && r.key !== node.parent?.key);
  const shown = targets.filter((r) => r.path.toLowerCase().includes(q.trim().toLowerCase()));
  const go = async (parent) => {
    onClose();
    const done = parent ? t('Moved into {label}', { label: parent.path.split('/').join(' › ') }) : t('Moved to the top level');
    await moveLabel(node.path, parent ? `${parent.path}/${node.leaf}` : node.leaf, toast, done);
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{t('Move "{name}"', { name: node.leaf })}</DialogTitle>
      <DialogContent sx={{ px: 1.5, pb: 0 }}>
        {targets.length > 8 && <TextField size="small" fullWidth placeholder={t('Find a label')} value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 1, px: 1 }} />}
        <List dense>
          {node.depth > 0 && (
            <ListItemButton onClick={() => go(null)} sx={{ borderRadius: '12px' }}>
              <ListItemText primary={t('Top level')} secondary={t('Not nested in another label')} />
            </ListItemButton>
          )}
          {shown.map((r) => (
            <ListItemButton key={r.key} onClick={() => go(r)} sx={{ borderRadius: '12px' }}>
              <ListItemText primary={r.path.split('/').join(' › ')} slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }} />
            </ListItemButton>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Cancel')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function EditLabelsDialog({ open, onClose }) {
  const full = useMediaQuery('(max-width:599px)');
  const notes = useNotes();
  const prefs = useLabelPrefs();
  const { toast } = useShell();
  const sort = prefs.sort || 'az';
  const tree = useMemo(() => buildLabelTree(notes), [notes]);
  const [closed, setClosed] = useState(() => new Set());
  const rows = flatten(tree.roots, sort, (n) => !closed.has(n.key));
  const allRows = flatten(tree.roots, sort);
  const [name, setName] = useState('');
  const [dragging, setDragging] = useState(null);
  const dragRef = useRef(null);
  const [overTop, setOverTop] = useState(false);
  const [moving, setMoving] = useState(null);
  const [sortMenu, setSortMenu] = useState(null);
  const toggle = (n) => {
    const next = new Set(closed);
    if (next.has(n.key)) next.delete(n.key);
    else next.add(n.key);
    toggleFold(n.key, !next.has(n.key), () => setClosed(next));
  };
  const create = () => {
    const v = typedLabel(name).trim();
    if (!v) return;
    setExtraLabels(addLabel(getExtraLabels(), v));
    setName('');
    toast(t('Created {label}', { label: v.replace(/\s*\/\s*/g, '/').split('/').join(' › ') }));
  };
  const sortName = t(SORTS.find(([v]) => v === sort)[1]);
  const sortButton = (
    <Button
      color="inherit"
      size="small"
      startIcon={<SortRounded />}
      onClick={(e) => setSortMenu(e.currentTarget)}
      aria-haspopup="menu"
      aria-label={t('Sort labels, now {order}', { order: sortName })}
      sx={{ minHeight: 40, px: 1.5, fontWeight: 500 }}
    >
      {sortName}
    </Button>
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={full}
      slotProps={{ paper: { sx: (t) => ({ bgcolor: full ? 'background.default' : 'background.paper', backgroundImage: 'none', ...(full ? {} : { borderRadius: '28px' }), ...(t.palette.mode === 'dark' && !full ? { bgcolor: '#262626' } : {}) }) } }}
    >
      {full ? (
        <AppBar position="sticky" sx={{ pt: 'env(safe-area-inset-top)' }}>
          <Toolbar>
            <IconButton edge="start" color="inherit" aria-label={t('Close')} onClick={onClose}>
              <Close />
            </IconButton>
            <Typography variant="h6" sx={{ ml: 1, flex: 1 }}>
              {t('Edit labels')}
            </Typography>
            {sortButton}
          </Toolbar>
        </AppBar>
      ) : (
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', pr: 2 }}>
          <Box sx={{ flex: 1 }}>{t('Edit labels')}</Box>
          {sortButton}
        </DialogTitle>
      )}
      <Menu anchorEl={sortMenu} open={!!sortMenu} onClose={() => setSortMenu(null)} slotProps={{ list: { dense: true, 'aria-label': t('Sort labels') } }}>
        {SORTS.map(([v, l]) => (
          <MenuItem
            key={v}
            selected={sort === v}
            onClick={() => {
              setLabelPrefs({ sort: v });
              setSortMenu(null);
            }}
          >
            <ListItemIcon>{sort === v && <Check fontSize="small" />}</ListItemIcon>
            {t(l)}
          </MenuItem>
        ))}
      </Menu>
      <Box sx={{ px: 2, pt: full ? 2 : 0, pb: 1 }}>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
          sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: 0.5, height: 48, borderRadius: '24px', bgcolor: 'surface.search', '&:focus-within': { outline: '2px solid', outlineColor: 'primary.main' } }}
        >
          <AddRounded sx={{ color: 'text.secondary' }} />
          <InputBase value={name} onChange={(e) => setName(e.target.value)} placeholder={t('New label')} sx={{ flex: 1 }} inputProps={{ 'aria-label': t('New label name'), enterKeyHint: 'done' }} />
          {name.trim() && (
            <Button type="submit" variant="contained" size="small" sx={{ minHeight: 36 }}>
              {t('Create')}
            </Button>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 1.5, pt: 0.75 }}>
          {t('Type "/" to nest, for example Work/Projects.')}
        </Typography>
      </Box>
      <Box component="ul" sx={{ m: 0, px: 1, pb: 2 }}>
        {dragging && dragging.depth > 0 && (
          <Box
            component="li"
            onDragOver={(e) => {
              e.preventDefault();
              setOverTop(true);
            }}
            onDragLeave={() => setOverTop(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setOverTop(false);
              const from = dragRef.current || dragging;
              dragRef.current = null;
              setDragging(null);
              await moveLabel(from.path, from.leaf, toast, t('Moved to the top level'));
            }}
            sx={{ listStyle: 'none', minHeight: 44, my: 0.5, borderRadius: '22px', border: '2px dashed', borderColor: overTop ? 'primary.main' : 'divider', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary', typography: 'body2' }}
          >
            {t('Drop here to move to the top level')}
          </Box>
        )}
        {rows.map((n) => (
          <Row key={n.key} node={n} all={allRows} dragging={dragging} setDragging={setDragging} dragRef={dragRef} onMoveTo={setMoving} open={!closed.has(n.key)} onToggle={toggle} />
        ))}
        {!rows.length && (
          <Typography color="text.secondary" sx={{ px: 2, py: 3, textAlign: 'center' }}>
            {t('No labels yet. Type a name above to create one.')}
          </Typography>
        )}
      </Box>
      {!full && (
        <DialogActions>
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1, px: 1.5 }}>
            {t('Tap a name to rename it. Drag a label onto another to nest it.')}
          </Typography>
          <Button onClick={onClose}>{t('Done')}</Button>
        </DialogActions>
      )}
      <MoveDialog node={moving} rows={allRows} onClose={() => setMoving(null)} />
    </Dialog>
  );
}
