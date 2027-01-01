import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, ListItemIcon, Menu, MenuItem, TextField } from '@mui/material';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import DriveFileRenameOutlineRounded from '@mui/icons-material/DriveFileRenameOutlineRounded';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { extOf, fileName } from './attachments';
import { useDownload } from './useDownload';
import { isEnter } from '../keys';
import { t } from '../i18n';

/**
 * What can be done with a file, picture or voice note in a note. file: { name, href }.
 *
 *   onView          shows a picture over the whole screen
 *   onOpen          shows it here; without it "Open" is a new tab (only for what browsers show: PDFs, and what isn't ours)
 *   onRename(name)  gives it another name in this note. Without it, or without onRemove, that isn't offered.
 *   onRemove        takes it out of the note
 */
export default function FileMenu({ open, anchorEl, onClose, file, onView, onOpen, onRename, onRemove }) {
  const [name, setName] = useState(null); // being typed, in the window for it
  const onDownload = useDownload();
  const href = file?.href || '';
  const ext = extOf(href); // none: a file from elsewhere, which our server can't hand out as a download
  const link = { component: 'a', target: '_blank', rel: 'noopener noreferrer', onClick: onClose };
  // The menu gives the focus back to its button as it closes, so it closes first.
  const then = (fn) => () => {
    flushSync(onClose);
    fn();
  };
  const rename = () => {
    onRename(fileName(name));
    setName(null);
  };
  return (
    <>
      <Menu anchorEl={anchorEl} open={open} onClose={onClose}>
        {onView && (
          <MenuItem onClick={then(onView)}>
            <ListItemIcon>
              <OpenInFullRounded />
            </ListItemIcon>
            {t('View')}
          </MenuItem>
        )}
        {(ext === 'pdf' || (!ext && !onView)) && (
          <MenuItem {...(onOpen && ext ? { onClick: then(onOpen) } : { ...link, href })}>
            <ListItemIcon>
              <OpenInNewRounded />
            </ListItemIcon>
            {t('Open')}
          </MenuItem>
        )}
        {onRename && (
          <MenuItem onClick={then(() => setName(file.name))}>
            <ListItemIcon>
              <DriveFileRenameOutlineRounded />
            </ListItemIcon>
            {t('Rename')}
          </MenuItem>
        )}
        {ext && (
          <MenuItem
            {...link}
            href={`${href}?download=1`}
            onClick={(e) => {
              onClose();
              onDownload(e);
            }}
          >
            <ListItemIcon>
              <FileDownloadOutlined />
            </ListItemIcon>
            {t('Download')}
          </MenuItem>
        )}
        {onRemove && (
          <MenuItem onClick={then(onRemove)}>
            <ListItemIcon>
              <DeleteOutlineRounded />
            </ListItemIcon>
            {t('Remove from note')}
          </MenuItem>
        )}
      </Menu>
      <Dialog open={name != null} onClose={() => setName(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('Rename file')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            variant="filled"
            label={t('Name')}
            value={name || ''}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (!isEnter(e) || !name.trim()) return;
              e.preventDefault(); // the button has the focus again right away: this key would press it
              rename();
            }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setName(null)}>{t('Cancel')}</Button>
          <Button disabled={!name?.trim()} onClick={rename}>
            {t('Rename')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
