// What the windows about a module have in common: a line on how things stand, and what the module may do, in words.
import { Box, Chip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { permissionIcon } from './custom/permissionIcons';
import { permissionLong, permissionShort } from './custom/words';

/** One line on how it stands. tone: 'success', 'error' or nothing. */
export function Line({ tone, Icon, id, children }) {
  return (
    <Box
      id={id}
      sx={[
        { display: 'flex', gap: 1.25, mt: 3, px: 1.75, py: 1.25, borderRadius: '12px', fontSize: '0.8125rem', lineHeight: '1.25rem', fontWeight: 500, overflowWrap: 'anywhere', bgcolor: 'action.hover' },
        !!tone && (({ palette }) => ({ bgcolor: alpha(palette[tone].main, palette.mode === 'dark' ? 0.18 : 0.12), color: palette[tone][palette.mode === 'dark' ? 'light' : 'dark'] })),
      ]}
    >
      <Icon fontSize="small" />
      {children}
    </Box>
  );
}

/** Each permission with its picture, and in full. before(name): a few words that stand before those, or nothing. */
export function Permissions({ names, before, sx }) {
  return (
    <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5, ...sx }}>
      {names.map((p) => {
        const Icon = permissionIcon(p);
        const word = before?.(p);
        return (
          <Box component="li" key={p} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
            <Icon sx={{ mt: 0.5, color: 'text.secondary' }} />
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography sx={{ fontSize: '0.9375rem', fontWeight: 500 }}>{permissionShort(p)}</Typography>
              <Typography variant="body2" color="textSecondary">
                {word && (
                  <Box component="span" sx={{ color: 'primary.main', fontWeight: 600 }}>
                    {word}
                    {' · '}
                  </Box>
                )}
                {permissionLong(p)}
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** Words side by side, each in a frame of its own. */
export const Chips = ({ words, sx }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, ...sx }}>
    {words.map((word, i) => (
      <Chip key={i} size="small" variant="outlined" label={word} />
    ))}
  </Box>
);
