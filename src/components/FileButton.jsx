import { useState } from 'react';
import { IconButton } from '@mui/material';
import MoreVert from '@mui/icons-material/MoreVert';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import { lazyDialog } from '../lazyDialog';
import { t } from '../i18n';

const FileMenu = lazyDialog(() => import('./FileMenu'));
const stop = (e) => {
  e.stopPropagation();
  if (e.type === 'click' && e.currentTarget.contains(e.target)) e.preventDefault(); // (the picture it is on can be a link)
};

/** The three dots on a file card, picture or voice note. `actions`: see FileMenu. With onView there is a button for that too. */
export default function FileButton({ file, className, sx, ...actions }) {
  const { onView } = actions;
  const look = [{ width: 40, height: 40 }, sx];
  const [anchor, setAnchor] = useState(null);
  return (
    // (What is pressed in the menu isn't a press on the card that this is on.)
    <span className={className} onClick={stop} onKeyDown={stop} role="presentation">
      {onView && (
        <IconButton onClick={onView} aria-label={t('View {name}', { name: file.name })} sx={look}>
          <OpenInFullRounded fontSize="small" />
        </IconButton>
      )}
      <IconButton
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-label={t('{name}, file options', { name: file.name })}
        sx={look}
      >
        <MoreVert fontSize="small" />
      </IconButton>
      <FileMenu open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} file={file} {...actions} />
    </span>
  );
}
