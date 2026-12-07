import {
  Button,
  Dialog,
  DialogActions,
  DialogTitle,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Circle from '@mui/icons-material/Circle';
import { useNavigate } from 'react-router-dom';
import { useNotes } from '../hooks';
import { BUILT_IN_TEMPLATES } from '../templates';
import { noteColor } from '../notes';

export default function TemplatePicker({ open, onClose, onPick }) {
  const mine = useNotes({ templates: true }) || [];
  const theme = useTheme();
  const nav = useNavigate();
  const row = (t) => (
    <ListItemButton key={t.id} onClick={() => onPick({ title: t.title, content: t.content, tags: t.tags, color: t.color })}>
      <ListItemIcon sx={{ minWidth: 36 }}>
        <Circle sx={{ color: noteColor(t.color, theme.palette.mode) || 'grey.400', fontSize: 18 }} />
      </ListItemIcon>
      <ListItemText primary={t.title || 'Untitled template'} secondary={(t.content || '').replace(/\s+/g, ' ').slice(0, 60)} slotProps={{ secondary: { noWrap: true } }} />
    </ListItemButton>
  );
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>New from template</DialogTitle>
      <List sx={{ pt: 0 }}>
        {mine.length > 0 && <ListSubheader disableSticky>Your templates</ListSubheader>}
        {mine.map(row)}
        <ListSubheader disableSticky>Built in</ListSubheader>
        {BUILT_IN_TEMPLATES.map(row)}
      </List>
      <DialogActions>
        <Button
          color="inherit"
          onClick={() => {
            onClose();
            nav('/marketplace');
          }}
        >
          Browse more
        </Button>
        <Button
          color="inherit"
          sx={{ mr: 'auto' }}
          onClick={() => {
            onClose();
            nav('/templates');
          }}
        >
          Manage templates
        </Button>
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
}
