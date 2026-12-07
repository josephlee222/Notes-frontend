import { useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogTitle,
  IconButton,
  InputBase,
  List,
  ListItem,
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
import EditOutlined from '@mui/icons-material/EditOutlined';
import { addLabel, deleteLabel, getExtraLabels, labelKey, renameLabel, setExtraLabels } from '../notes';
import { useShell } from './shell';

function Row({ label, others }) {
  const { toast } = useShell();
  const [value, setValue] = useState(label.name);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const save = async () => {
    const v = value.trim().replace(/\s*\/\s*/g, '/');
    setEditing(false);
    if (!v || v === label.name) {
      setValue(label.name);
      return;
    }
    const merging = others.some((o) => labelKey(o.name) === labelKey(v) && labelKey(o.name) !== labelKey(label.name));
    await renameLabel(label.name, v);
    toast(merging ? `Merged into ${v}` : 'Label renamed');
  };
  return (
    <ListItem
      disableGutters
      sx={{ pl: 1 + label.depth * 2.5, gap: 1, minHeight: 56 }}
      secondaryAction={
        editing ? (
          <IconButton aria-label="Save label" onClick={save}>
            <Check />
          </IconButton>
        ) : (
          <IconButton aria-label={`Rename ${label.name}`} onClick={() => setEditing(true)}>
            <EditOutlined />
          </IconButton>
        )
      }
    >
      {editing ? (
        <Tooltip title="Delete label">
          <IconButton aria-label={`Delete ${label.name}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setConfirm(true)}>
            <DeleteOutlined />
          </IconButton>
        </Tooltip>
      ) : (
        <LabelOutlined sx={{ mx: 1.5, color: 'text.secondary' }} />
      )}
      <InputBase
        value={editing ? value : label.depth ? label.leaf : label.name}
        readOnly={!editing}
        onFocus={() => {
          setValue(label.name);
          setEditing(true);
        }}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        onBlur={(e) => !e.relatedTarget?.closest?.('[aria-label="Save label"]') && save()}
        sx={{ flex: 1, minWidth: 0, mr: 6, borderBottom: editing ? 2 : 0, borderColor: 'primary.main', '& input': { textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' } }}
        inputProps={{ 'aria-label': `Label ${label.name}` }}
      />
      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Delete the label "{label.name}"?</DialogTitle>
        <Box sx={{ px: 3 }}>
          <Typography color="text.secondary">It is removed from {label.count === 1 ? 'one note' : `${label.count} notes`}. The notes themselves stay.</Typography>
        </Box>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              setConfirm(false);
              await deleteLabel(label.name);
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

export default function EditLabelsDialog({ open, onClose, labels }) {
  const full = useMediaQuery('(max-width:599px)');
  const [name, setName] = useState('');
  const create = () => {
    if (!name.trim()) return;
    setExtraLabels(addLabel(getExtraLabels(), name));
    setName('');
  };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" fullScreen={full}>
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
      <List sx={{ px: 2 }}>
        <ListItem disableGutters sx={{ pl: 1, gap: 1, minHeight: 56 }} secondaryAction={name.trim() && <IconButton aria-label="Create label" onClick={create}><Check /></IconButton>}>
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
        {labels.map((l) => (
          <Row key={labelKey(l.name)} label={l} others={labels} />
        ))}
      </List>
      <Typography variant="caption" color="text.secondary" sx={{ px: 3, pb: 1 }}>
        Use "/" to nest a label, for example Work/Projects. Renaming a label to an existing name merges them.
      </Typography>
      {!full && (
        <DialogActions>
          <Button onClick={onClose}>Done</Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
