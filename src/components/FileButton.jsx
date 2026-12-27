import { useState } from 'react';
import { IconButton } from '@mui/material';
import MoreVert from '@mui/icons-material/MoreVert';
import { lazyDialog } from '../lazyDialog';
import { t } from '../i18n';

const FileMenu = lazyDialog(() => import('./FileMenu'));
const stop = (e) => e.stopPropagation();

/** The three dots on a file card, picture or voice note. `actions`: see FileMenu. */
export default function FileButton({ file, className, sx, ...actions }) {
  const [anchor, setAnchor] = useState(null);
  return (
    // (What is pressed in the menu isn't a press on the card that this is on.)
    <span className={className} onClick={stop} onKeyDown={stop} role="presentation">
      <IconButton
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-label={t('{name}, file options', { name: file.name })}
        sx={[{ width: 40, height: 40 }, sx]}
      >
        <MoreVert fontSize="small" />
      </IconButton>
      <FileMenu open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} file={file} {...actions} />
    </span>
  );
}
