import { useMemo, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputBase,
  List,
  ListItem,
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
import AddRounded from '@mui/icons-material/AddRounded';
import Check from '@mui/icons-material/Check';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import DragIndicator from '@mui/icons-material/DragIndicator';
import DriveFileMoveOutlined from '@mui/icons-material/DriveFileMoveOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { addLabel, deleteLabel, getExtraLabels, labelKey, renameLabel, setExtraLabels } from '../notes';
import { useNotes } from '../hooks';
import { buildLabelTree, flatten, LABEL_COLORS, isPinned, moveLabelPrefs, removeLabelPrefs, setLabelPrefs, togglePin, useLabelPrefs } from '../labels';
import { ColorDot, LabelMenu } from './LabelsSection';
import { useShell } from './shell';

const INDENT = 2; // theme spacing per level (16px)
const SORTS = [
  ['az', 'A to Z'],
  ['used', 'Most used'],
  ['recent', 'Recently used'],
];

// Rename a label to a new place, carrying its pins and colours along.
async function moveLabel(from, to) {
  await renameLabel(from, to);
  moveLabelPrefs(from, to);
}

function Row({ node, all, dragging, setDragging, dragRef, onMoveTo }) {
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
    const v = value.trim().replace(/\s*\/\s*/g, '/').replace(/^\/+|\/+$/g, '');
    setEditing(false);
    if (!v || v === node.path) {
      setValue(node.path);
      return;
    }
    const merging = all.some((o) => o.key === labelKey(v) && o.key !== node.key);
    await moveLabel(node.path, v);
    toast(merging ? `Merged into ${v.split('/').join(' › ')}` : 'Label renamed');
  };
  // Dropping one label on another nests it there.
  const canDrop = () => {
    const d = dragRef.current;
    return d && d.key !== node.key && !node.key.startsWith(`${d.key}/`) && d.parent?.key !== node.key;
  };
  return (
    <ListItem
      disableGutters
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
        await moveLabel(from.path, `${node.path}/${from.leaf}`);
        toast(`Moved into ${node.path.split('/').join(' › ')}`);
      }}
      sx={{
        pl: 0.5 + node.depth * INDENT,
        pr: 0.5,
        gap: 0.5,
        minHeight: 52,
        borderRadius: '12px',
        outline: over ? '2px solid' : 'none',
        outlineColor: 'primary.main',
        bgcolor: over ? 'primaryContainer.main' : 'transparent',
        opacity: dragging?.key === node.key ? 0.5 : 1,
      }}
    >
      <Tooltip title="Drag onto another label to nest it">
        <Box
          aria-hidden
          draggable={!editing}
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
          sx={{ display: { xs: 'none', sm: 'flex' }, alignSelf: 'stretch', alignItems: 'center', px: 0.5, color: 'text.disabled', cursor: 'grab', flexShrink: 0 }}
        >
          <DragIndicator fontSize="small" />
        </Box>
      </Tooltip>
      {editing ? (
        <Tooltip title="Delete label">
          <IconButton aria-label={`Delete ${node.path}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setConfirm(true)}>
            <DeleteOutlined />
          </IconButton>
        </Tooltip>
      ) : (
        <Box sx={{ width: 40, flexShrink: 0, display: 'flex', justifyContent: 'center', color: 'text.secondary' }}>{color ? <ColorDot color={color} size={14} /> : <LabelOutlined />}</Box>
      )}
      <InputBase
        value={editing ? value : node.leaf}
        readOnly={!editing}
        multiline={!editing}
        onFocus={() => {
          setValue(node.path);
          setEditing(true);
        }}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), save())}
        onBlur={(e) => !e.relatedTarget?.closest?.('[aria-label="Save label"]') && save()}
        sx={{ flex: 1, minWidth: 0, borderBottom: editing ? 2 : 0, borderColor: 'primary.main', '& textarea, & input': { overflowWrap: 'anywhere' } }}
        inputProps={{ 'aria-label': `Label ${node.path}` }}
      />
      {editing ? (
        <IconButton aria-label="Save label" onClick={save}>
          <Check />
        </IconButton>
      ) : (
        <>
          <Tooltip title={pinned ? 'Unpin from sidebar' : 'Pin to sidebar'}>
            <IconButton aria-label={`${pinned ? 'Unpin' : 'Pin'} ${node.path}`} aria-pressed={pinned} onClick={() => togglePin(node.path)} sx={{ color: pinned ? 'primary.dark' : 'text.secondary' }}>
              {pinned ? <PushPin fontSize="small" /> : <PushPinOutlined fontSize="small" />}
            </IconButton>
          </Tooltip>
          <IconButton aria-label={`More for ${node.path}`} onClick={(e) => setMenu(e.currentTarget)}>
            <MoreVert />
          </IconButton>
        </>
      )}
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)} slotProps={{ list: { dense: true } }}>
        <MenuItem
          onClick={(e) => {
            setColorMenu(menu);
            setMenu(null);
            e.stopPropagation();
          }}
        >
          <ListItemIcon>
            <PaletteOutlined fontSize="small" />
          </ListItemIcon>
          Colour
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
          Move to…
        </MenuItem>
        <MenuItem
          onClick={() => {
            setMenu(null);
            setConfirm(true);
          }}
        >
          <ListItemIcon>
            <DeleteOutlined fontSize="small" />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>
      <LabelMenu anchor={colorMenu} path={node.path} onClose={() => setColorMenu(null)} />
      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Delete the label "{node.path.split('/').join(' › ')}"?</DialogTitle>
        <Box sx={{ px: 3 }}>
          <Typography color="text.secondary">
            It is removed from {node.own === 1 ? 'one note' : `${node.own} notes`}. The notes themselves stay{node.children.length ? ', and labels nested in it are kept' : ''}.
          </Typography>
        </Box>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              setConfirm(false);
              setEditing(false);
              await deleteLabel(node.path);
              removeLabelPrefs(node.path);
              toast('Label deleted');
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </ListItem>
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
    await moveLabel(node.path, parent ? `${parent.path}/${node.leaf}` : node.leaf);
    toast(parent ? `Moved into ${parent.path.split('/').join(' › ')}` : 'Moved to the top level');
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Move "{node.leaf}"</DialogTitle>
      <DialogContent sx={{ px: 1.5, pb: 0 }}>
        {targets.length > 8 && <TextField size="small" fullWidth placeholder="Find a label" value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 1, px: 1 }} />}
        <List dense>
          {node.depth > 0 && (
            <ListItemButton onClick={() => go(null)} sx={{ borderRadius: '12px' }}>
              <ListItemText primary="Top level" secondary="Not nested in another label" />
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
        <Button onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function EditLabelsDialog({ open, onClose }) {
  const full = useMediaQuery('(max-width:599px)');
  const notes = useNotes();
  const prefs = useLabelPrefs();
  const { toast } = useShell();
  const tree = useMemo(() => buildLabelTree(notes), [notes]);
  const rows = flatten(tree.roots, prefs.sort || 'az');
  const [name, setName] = useState('');
  const [dragging, setDragging] = useState(null);
  const dragRef = useRef(null);
  const [overTop, setOverTop] = useState(false);
  const [moving, setMoving] = useState(null);
  const create = () => {
    if (!name.trim()) return;
    setExtraLabels(addLabel(getExtraLabels(), name));
    setName('');
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={full}>
      {full ? (
        <AppBar position="sticky">
          <Toolbar>
            <IconButton edge="start" color="inherit" aria-label="Close" onClick={onClose}>
              <Close />
            </IconButton>
            <Typography variant="h6" sx={{ ml: 1 }}>
              Edit labels
            </Typography>
          </Toolbar>
        </AppBar>
      ) : (
        <DialogTitle>Edit labels</DialogTitle>
      )}
      <Box sx={{ px: 3, pb: 1, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary">
          Sort
        </Typography>
        <Box role="radiogroup" aria-label="Sort labels" sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
          {SORTS.map(([v, l]) => (
            <Button
              key={v}
              size="small"
              role="radio"
              aria-checked={(prefs.sort || 'az') === v}
              variant={(prefs.sort || 'az') === v ? 'contained' : 'outlined'}
              color={(prefs.sort || 'az') === v ? 'primary' : 'inherit'}
              onClick={() => setLabelPrefs({ sort: v })}
              sx={{ minHeight: 32, px: 1.5, borderColor: 'divider' }}
            >
              {l}
            </Button>
          ))}
        </Box>
      </Box>
      <Divider />
      <List sx={{ px: 1.5 }}>
        <ListItem disableGutters sx={{ pl: 1, gap: 1, minHeight: 52 }} secondaryAction={name.trim() && <IconButton aria-label="Create label" onClick={create}><Check /></IconButton>}>
          <AddRounded sx={{ mx: 1.5, color: 'text.secondary' }} />
          <InputBase
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && create()}
            placeholder="Create new label"
            sx={{ flex: 1, mr: 6 }}
            inputProps={{ 'aria-label': 'New label name' }}
          />
        </ListItem>
        {dragging && dragging.depth > 0 && (
          <ListItem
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
              await moveLabel(from.path, from.leaf);
              toast('Moved to the top level');
            }}
            sx={{ minHeight: 48, my: 0.5, borderRadius: '12px', border: '2px dashed', borderColor: overTop ? 'primary.main' : 'divider', justifyContent: 'center', color: 'text.secondary', typography: 'body2' }}
          >
            Drop here to move to the top level
          </ListItem>
        )}
        {rows.map((n) => (
          <Row key={n.key} node={n} all={rows} dragging={dragging} setDragging={setDragging} dragRef={dragRef} onMoveTo={setMoving} />
        ))}
      </List>
      <Typography variant="caption" color="text.secondary" sx={{ px: 3, pb: 1 }}>
        Use "/" to nest a label, for example Work/Projects, or drag a label onto another. Renaming a label to an existing name merges them.
      </Typography>
      {!full && (
        <DialogActions>
          <Button onClick={onClose}>Done</Button>
        </DialogActions>
      )}
      <MoveDialog node={moving} rows={rows} onClose={() => setMoving(null)} />
    </Dialog>
  );
}
