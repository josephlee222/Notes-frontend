// Closer, further, everything, and away with what is selected: at the corner of the blocks.
import { Box } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import FitScreenOutlined from '@mui/icons-material/FitScreenOutlined';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import { t } from 'notes-kit/react';
import { ToolButton } from '../../ui/controls.jsx';

/** (On a phone two fingers do it, so there is only what they can't.) */
export function ZoomBar({ narrow, board, selected, onDelete }) {
  const items = [
    !narrow && { label: t('Smaller'), icon: RemoveRounded, onClick: () => board.current.zoom(-1) },
    !narrow && { label: t('Larger'), icon: AddRounded, onClick: () => board.current.zoom(1) },
    { label: t('Show all blocks'), icon: FitScreenOutlined, onClick: () => board.current.fit() },
    { label: t('Delete the block'), icon: DeleteOutlined, onClick: onDelete, disabled: !selected },
  ].filter(Boolean);
  return (
    <Box
      role="toolbar"
      aria-label={t('Blocks')}
      sx={{ position: 'absolute', zIndex: 5, right: 16, bottom: narrow ? 76 : 16, display: 'flex', p: '4px', gap: '2px', borderRadius: '16px', bgcolor: 'background.paper', border: 1, borderColor: 'divider', boxShadow: '0 2px 12px rgba(0, 0, 0, 0.14)' }}
    >
      {items.map((item) => (
        // (What is selected stays selected.)
        <ToolButton key={item.label} {...item} size="medium" onMouseDown={(e) => e.preventDefault()} sx={{ width: 40, height: 40, borderRadius: '12px' }} />
      ))}
    </Box>
  );
}
