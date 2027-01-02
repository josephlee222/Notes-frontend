// A tile in the list of parts: an icon and a name, to press or to drag onto the screen.
import { Box, ButtonBase, CircularProgress } from '@mui/material';
import { Icon } from 'notes-kit/react';

/** What the arrow keys go through: data-tile says which one it is. */
export const TILE = '[data-tile]';
/** The tiles of a group beside each other. tall: as many as fit, each with its icon over its name. */
export const tilesIn = (tall) => ({ display: 'grid', gap: 1, gridTemplateColumns: tall ? 'repeat(auto-fill, minmax(76px, 1fr))' : 'repeat(auto-fill, minmax(max(calc(50% - 5px), 6.75rem), 1fr))' });

/** A long name in Japanese goes over where a word of it ends: アイコン|ボタン. */
const overAtWords = (name) => name.replace(/([ァ-ヶー]{4}|折れ線)(ボタン|ボックス|グラフ)/g, '$1\u200b$2');

/** best: Enter in the search would take this one; own: one of the person's own; busy: it is being fetched. The rest goes to the button. */
export function TileButton({ id, icon, name, tall, best, own, busy, sx, ...rest }) {
  const size = tall ? 24 : 18;
  return (
    <ButtonBase
      data-tile={id}
      onContextMenu={(e) => e.preventDefault()}
      aria-busy={busy || undefined}
      {...rest}
      sx={[
        { borderRadius: '12px', border: 1, borderColor: best ? 'text.secondary' : own ? 'accent.main' : 'divider', bgcolor: 'background.paper', fontSize: '0.875rem', fontWeight: 500, touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' },
        tall ? { flexDirection: 'column', gap: 0.75, px: 0.5, py: 1.25, minHeight: 76, fontSize: '0.8125rem', textAlign: 'center', lineHeight: 1.25, border: 0, bgcolor: 'action.hover', borderRadius: '16px' } : { justifyContent: 'flex-start', gap: 0.75, pl: 1.25, pr: 0.25, minHeight: 40, textAlign: 'start', lineHeight: 1.2, fontSize: '0.8125rem' },
        tall && own && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
        {
          transition: 'border-color 150ms, background-color 150ms, box-shadow 150ms, filter 150ms',
          '@media (hover: hover)': { cursor: 'grab', '&:hover': tall ? (own ? { filter: 'brightness(1.06)' } : { bgcolor: 'action.selected' }) : { borderColor: own ? 'accent.main' : 'text.secondary', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)' } },
        },
        sx,
      ].flat()}
    >
      {busy ? <CircularProgress size={size} color="inherit" sx={{ flex: 'none' }} /> : icon && <Icon of={icon} sx={{ fontSize: size, color: tall && own ? 'inherit' : 'text.secondary', flex: 'none' }} />}
      <Box component="span" sx={{ minWidth: 0, overflowWrap: 'break-word', '&:lang(ja)': { wordBreak: 'keep-all', overflowWrap: 'anywhere' }, ...(own && { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: '2', overflow: 'hidden', overflowWrap: 'anywhere' }) }}>{overAtWords(name)}</Box>
    </ButtonBase>
  );
}
