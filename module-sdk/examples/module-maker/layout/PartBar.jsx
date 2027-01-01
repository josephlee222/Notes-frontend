// What can be done to the selected part at once: a bar that floats over the bottom of the canvas.
import { Box, Divider } from '@mui/material';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import BookmarkAddOutlined from '@mui/icons-material/BookmarkAddOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import SelectAllRounded from '@mui/icons-material/SelectAllRounded';
import { t } from 'notes-kit/react';
import { canRemove, findPart } from '../model/project.js';
import { ToolButton } from '../ui/controls.jsx';
import { canStep } from './actions.js';
import { kindName, useDragging, usePlanner } from './Planner.jsx';

const keys = (label, key) => `${label} (${key})`;
const ALT = /Mac|iP/.test(globalThis.navigator?.platform || '') ? '⌥' : 'Alt+';

export function PartBar() {
  const { project, selected, select, do: act } = usePlanner();
  const dragging = useDragging();
  const at = selected && findPart(project, selected);
  const shown = !!at && !dragging;
  const around = at?.path.at(-1);
  return (
    <Box
      role="toolbar"
      aria-label={t('Selected part')}
      inert={!shown}
      sx={{
        ...{ position: 'absolute', left: '50%', bottom: 16, zIndex: 2, display: 'flex', alignItems: 'center', gap: 0.5, p: 0.75, borderRadius: '18px', bgcolor: 'background.paper', boxShadow: (theme) => `0 1px 3px rgba(0, 0, 0, 0.16), 0 6px 20px rgba(0, 0, 0, 0.16)${theme.palette.mode === 'dark' ? ', 0 0 0 1px rgba(255, 255, 255, 0.14), 0 8px 28px rgba(0, 0, 0, 0.6)' : ''}` },
        ...{ transition: 'opacity 180ms, transform 180ms', opacity: shown ? 1 : 0, transform: shown ? 'translate(-50%, 0)' : 'translate(-50%, 12px)', pointerEvents: shown ? 'auto' : 'none' },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
      }}
    >
      <ToolButton icon={ArrowUpwardRounded} label={keys(t('Move up'), `${ALT}↑`)} disabled={!shown || !canStep(project, selected, -1)} onClick={() => act.step(selected, -1)} />
      <ToolButton icon={ArrowDownwardRounded} label={keys(t('Move down'), `${ALT}↓`)} disabled={!shown || !canStep(project, selected, 1)} onClick={() => act.step(selected, 1)} />
      <ToolButton icon={SelectAllRounded} label={around ? t('Select what it is in: {part}', { part: kindName(around) }) : t('Select what it is in')} disabled={!around} onClick={() => select(around.name)} />
      <Divider orientation="vertical" flexItem sx={{ my: 1, mx: 0.25 }} />
      <ToolButton icon={ContentCopyOutlined} label={keys(t('Copy'), 'Ctrl+D')} onClick={() => act.copy(selected)} />
      <ToolButton icon={BookmarkAddOutlined} label={t('Save as your own part')} onClick={() => act.keep(selected)} />
      <ToolButton icon={DeleteOutlineRounded} label={keys(t('Delete'), 'Del')} disabled={!shown || !canRemove(project, selected)} onClick={() => act.remove(selected)} />
    </Box>
  );
}
