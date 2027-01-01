// What the details are made of: sections with a heading, cards, and lines in them.
import { Box, Typography } from '@mui/material';
import { Icon } from 'notes-kit/react';

/** A part of the page. id: for the index beside it and for setView({ reveal: { section } }). */
export const Section = ({ id, title, about, children }) => (
  <Box component="section" data-section={id} aria-labelledby={`section-${id}`} sx={{ scrollMarginTop: 24, '& + &': { mt: 6 } }}>
    <Typography id={`section-${id}`} component="h2" variant="h6" tabIndex={-1} sx={{ fontWeight: 600, outline: 'none' }}>
      {title}
    </Typography>
    {about && (
      <Typography variant="body2" color="textSecondary" sx={{ mt: 0.25, maxWidth: 560 }}>
        {about}
      </Typography>
    )}
    <Box sx={{ mt: 2 }}>{children}</Box>
  </Box>
);

/** White ground for lines that belong together. */
export const Lines = ({ children, sx, ...rest }) => (
  <Box component="ul" {...rest} sx={[{ listStyle: 'none', m: 0, p: 0, border: 1, borderColor: 'divider', borderRadius: '16px', bgcolor: 'background.paper', overflow: 'hidden', '& > li + li': { borderTop: 1, borderColor: 'divider' } }, sx].flat()}>
    {children}
  </Box>
);

/** One line: an icon, two lines of words, and what can be done at its end. */
export const Line = ({ icon, name, note, mono, end, sx, ...rest }) => (
  <Box component="li" {...rest} sx={[{ display: 'flex', alignItems: 'center', gap: 2, pl: 2, pr: end ? 1.25 : 2, py: 1.25, minHeight: 60 }, sx].flat()}>
    {icon && <Icon of={icon} sx={{ fontSize: 22, color: 'text.secondary', flex: 'none' }} />}
    <Words name={name} note={note} mono={mono} />
    {end}
  </Box>
);
export const Words = ({ name, note, mono }) => (
  <Box sx={{ flex: 1, minWidth: 0 }}>
    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere', ...(mono && { fontFamily: 'var(--mono)' }) }}>{name}</Typography>
    {note && <Typography variant="caption" color="textSecondary" component="div" sx={{ overflowWrap: 'anywhere' }}>{note}</Typography>}
  </Box>
);

/** An empty list, with what it is for and how to begin. */
export const Nothing = ({ children, action }) => (
  <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: '16px', p: 2.5 }}>
    <Typography variant="body2" color="textSecondary">{children}</Typography>
    {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
  </Box>
);
