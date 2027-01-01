// Something that is shared, in the list: its icon, what it is called, what it is for, and who made it. All of the card is the button that shows it.
import { useId } from 'react';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import { openPage, t } from 'notes-kit/react';
import { Tag, Tile } from '../ui/controls.jsx';
import { written } from '../words/languages.js';
import { byText, cardOf, copiesText, wordsOf } from './words.js';

/** The grid that they are in. */
export const GRID = { listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))' };
const box = { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between', gap: 1.5, p: 2, textAlign: 'left', borderRadius: '16px', bgcolor: 'background.paper', border: 1, borderColor: 'divider' };
const lines = (n) => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: n, overflow: 'hidden', overflowWrap: 'anywhere' });

/** A module has its own colour, and a part is grey. */
export const ItemTile = ({ item, size = 44 }) => {
  const { icon, color } = cardOf(item);
  return <Tile color={color || 'action.selected'} icon={icon} size={size} sx={!color && { color: 'text.primary' }} />;
};

export function GalleryCard({ item }) {
  const id = useId();
  const [title, about] = [wordsOf(item, 'title'), wordsOf(item, 'description')];
  return (
    <Box component="li" sx={{ display: 'flex', minWidth: 0 }}>
      <ButtonBase
        onClick={() => openPage('look', { id: item.id, title: title.text })}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-about ${id}-by`}
        sx={{ ...box, transition: 'border-color 200ms, box-shadow 200ms', '@media (hover: hover)': { '&:hover': { borderColor: 'text.disabled', boxShadow: '0 2px 10px rgba(0, 0, 0, 0.08)' } } }}
      >
        <Box sx={{ display: 'flex', gap: 1.75 }}>
          <ItemTile item={item} />
          <Box sx={{ minWidth: 0 }}>
            <Typography id={`${id}-title`} component="div" variant="subtitle1" lang={title.lang} sx={{ fontWeight: 600, lineHeight: 1.35, ...lines(2), ...written(title.lang) }}>{title.text}</Typography>
            <Typography id={`${id}-about`} component="div" variant="body2" color="textSecondary" lang={about.lang} sx={{ ...lines(2), ...written(about.lang) }}>{about.text}</Typography>
          </Box>
        </Box>
        <Box id={`${id}-by`} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 24 }}>
          <Typography variant="caption" color="textSecondary" noWrap>{byText(item)}</Typography>
          {item.hidden && <Tag>{t('Hidden')}</Tag>}
          <Typography variant="caption" color="textSecondary" sx={{ ml: 'auto', flex: 'none' }}>{copiesText(item)}</Typography>
        </Box>
      </ButtonBase>
    </Box>
  );
}

/** What stands there until they come. */
export const PaleCard = () => (
  <Box component="li" sx={box}>
    <Box sx={{ display: 'flex', gap: 1.75 }}>
      <Skeleton variant="rounded" width={44} height={44} sx={{ borderRadius: '12px', flex: 'none' }} />
      <Box sx={{ flex: 1 }}>
        <Skeleton width="60%" height={24} />
        <Skeleton width="85%" height={20} />
      </Box>
    </Box>
    <Skeleton width={72} height={24} />
  </Box>
);
