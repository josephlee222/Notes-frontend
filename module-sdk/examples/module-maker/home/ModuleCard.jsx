// A module on the first page: its icon, its name, where it shows, and when it was changed. All of the card is the button that opens it; the menu stands over that.
import { useId } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import { language, momentText, openMenu, openPage, t } from 'notes-kit/react';
import { shareItem, shareModule } from '../gallery/sharing.js';
import { placeOf } from '../model/catalogue.js';
import { askedText } from '../state/asked.js';
import { Tag, Tile } from '../ui/controls.jsx';
import { duplicate } from './actions.js';

/** What it is called in the language of the person, when it has a name in that. */
export const nameOf = (project) => project.names?.[language()] || project.name;
export const summaryOf = (project) => project.summaries?.[language()] || project.summary;

const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

/** asked: how it stands when an admin was asked for it, see useAsked(). */
export function ModuleCard({ project, asked, onDelete }) {
  const id = useId();
  const name = nameOf(project);
  const open = () => openPage('project', { id: project.key });
  const menu = (e) =>
    openMenu(
      e,
      [
        { label: t('Open'), icon: EditOutlined, onPick: open },
        { label: t('Duplicate'), icon: ContentCopyOutlined, onPick: () => duplicate(project.key) },
        shareItem(() => shareModule(project.key)),
        { divider: true },
        { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: onDelete },
      ],
      { label: name },
    );
  return (
    <Box
      component="li"
      onContextMenu={(e) => {
        e.preventDefault();
        menu({ currentTarget: e.currentTarget.querySelector('[aria-haspopup]') });
      }}
      sx={{ position: 'relative', display: 'flex', minWidth: 0 }}
    >
      <ButtonBase
        onClick={open}
        aria-label={name}
        aria-describedby={`${id}-about ${id}-more`}
        sx={{
          flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between', gap: 2, p: 2, textAlign: 'left', borderRadius: '16px', bgcolor: 'background.paper', border: 1, borderColor: 'divider',
          transition: 'border-color 200ms, box-shadow 200ms', '@media (hover: hover)': { '&:hover': { borderColor: 'text.disabled', boxShadow: '0 2px 10px rgba(0, 0, 0, 0.08)' } },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, pr: 5 }}>
          <Tile color={project.color} icon={project.icon} />
          <Box sx={{ minWidth: 0 }}>
            <Typography component="div" variant="subtitle1" title={name} sx={{ fontWeight: 600, lineHeight: 1.35, ...oneLine }}>{name}</Typography>
            <Typography id={`${id}-about`} component="div" variant="body2" color="textSecondary" sx={oneLine}>{summaryOf(project) || t('No description yet')}</Typography>
          </Box>
        </Box>
        <Box id={`${id}-more`} sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, rowGap: 1 }}>
          {asked && <Tag sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>{askedText(asked)}</Tag>}
          {project.shared && <Tag>{t('Shared')}</Tag>}
          {project.places?.map((id) => placeOf(id) && <Tag key={id}>{t(placeOf(id).name)}</Tag>)}
          <Typography variant="caption" color="textSecondary" sx={{ ml: 'auto', pl: 1 }}>
            {project.packed ? project.version : t('Not packed yet')} · {momentText(project.at)}
          </Typography>
        </Box>
      </ButtonBase>
      <IconButton aria-label={t('More about {name}', { name })} aria-haspopup="menu" onClick={menu} sx={{ position: 'absolute', top: 18, right: 8, width: 44, height: 44 }}>
        <MoreVertRounded />
      </IconButton>
    </Box>
  );
}
