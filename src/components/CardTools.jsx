// What a mouse (or the Tab key) finds on a note's card: the circle that selects it, and pin, archive and more at the
// bottom right; in the trash, restore and delete forever. Beside the card's own button, not inside it, so they are
// buttons too and pressing one never opens the note. On touch screens swiping and a long press do the same, and this
// file isn't fetched.
import { useState } from 'react';
import { Box, IconButton, ListItemIcon, Menu, MenuItem, Tooltip } from '@mui/material';
import PushPin from '@mui/icons-material/PushPin';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import ArchiveOutlined from '@mui/icons-material/ArchiveOutlined';
import UnarchiveOutlined from '@mui/icons-material/UnarchiveOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import LabelOutlined from '@mui/icons-material/LabelOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import RestoreFromTrash from '@mui/icons-material/RestoreFromTrash';
import DeleteForeverOutlined from '@mui/icons-material/DeleteForeverOutlined';
import { DUR, EASE, transition } from '../motion';
import { owns } from '../notes';
import { t } from '../i18n';

// Shown while the pointer or the keyboard's focus is on the card (its parent's parent), and while the menu is open.
const SHOWN = '*:hover > * > &, *:has(:focus-visible) > * > &, &[data-open]';
const fading = {
  opacity: 0, // (still there for the Tab key, and for the focus to come back to)
  transition: transition('opacity', DUR.short3, EASE.linear),
  animation: 'var(--dur-short3) linear backwards vt-fade-in',
  '@media (prefers-reduced-motion: reduce)': { transition: 'none', animation: 'none' },
  [SHOWN]: { opacity: 1, pointerEvents: 'auto' },
  '[data-selecting] &': { display: 'none' }, // then the whole card selects
};
// (With "Done" after it there is no room for it on the narrow cards of a small window.)
const ROW = { ...fading, display: 'flex', mb: '4px', '@media (max-width:599px)': { '&:not(:last-child)': { display: 'none' } } };
const SMALL = { width: 32, height: 32, minWidth: 32, minHeight: 32, p: 0, color: 'text.secondary', '& svg': { fontSize: 18 } };
// Where the mark of a selected card is (see NoteCard), with some room around it to hit.
const SELECT = {
  ...fading,
  position: 'absolute',
  top: -6,
  left: -6,
  width: 24,
  height: 24,
  minWidth: 24,
  minHeight: 24,
  p: 0,
  border: '2px solid',
  borderColor: 'text.disabled',
  bgcolor: 'background.paper',
  boxShadow: 1,
  '&::after': { content: '""', position: 'absolute', inset: '-6px' },
  '&:hover': { bgcolor: 'background.paper', borderColor: 'primary.main' },
};

function Tool({ name, icon, sx = SMALL, ...rest }) {
  return (
    <Tooltip title={name}>
      <IconButton aria-label={name} sx={sx} {...rest}>
        {icon}
      </IconButton>
    </Tooltip>
  );
}

export default function CardTools({ note, archiveView, onAction }) {
  const [menu, setMenu] = useState(null);
  const run = (action) => () => {
    setMenu(null);
    onAction(action, note);
  };
  const select = (e) => {
    // These buttons go away while selecting: the focus moves on to the card, which selects from then on.
    e.currentTarget.parentElement.parentElement.querySelector('.MuiCardActionArea-root')?.focus({ preventScroll: true });
    onAction('select', note);
  };
  const items = [
    ['color', t('Colour'), <PaletteOutlined key="i" />],
    ['labels', t('Labels'), <LabelOutlined key="i" />],
    owns(note) && ['trash', t('Move to trash'), <DeleteOutlined key="i" />],
  ].filter(Boolean);
  return (
    <>
      <Tool name={t('Select')} sx={SELECT} onClick={select} />
      <Box sx={ROW} data-open={menu ? '' : undefined}>
        {note.deleted ? (
          <>
            <Tool name={t('Restore')} icon={<RestoreFromTrash />} onClick={run('restore')} />
            <Tool name={t('Delete forever')} icon={<DeleteForeverOutlined />} onClick={run('purge')} />
          </>
        ) : (
          <>
            {!archiveView && <Tool name={note.pinned ? t('Unpin') : t('Pin')} icon={note.pinned ? <PushPin /> : <PushPinOutlined />} onClick={run('pin')} />}
            <Tool name={note.archived ? t('Unarchive') : t('Archive')} icon={note.archived ? <UnarchiveOutlined /> : <ArchiveOutlined />} onClick={run('archive')} />
            <Tool name={t('More')} icon={<MoreVert />} aria-haspopup="menu" onClick={(e) => setMenu(e.currentTarget)} />
          </>
        )}
      </Box>
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        {items.map(([action, label, icon]) => (
          <MenuItem key={action} onClick={run(action)}>
            <ListItemIcon>{icon}</ListItemIcon>
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
