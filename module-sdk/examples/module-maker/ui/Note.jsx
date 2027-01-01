// What is worth knowing about what stands around it, in a grey box. (A hint that one can close is in Hint.jsx.)
import { Box, Typography } from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Icon } from 'notes-kit/react';

export const Note = ({ icon = InfoOutlined, children, sx }) => (
  <Box role="note" sx={[{ display: 'flex', gap: 1.5, mt: 1.5, p: 1.5, borderRadius: '14px', bgcolor: 'action.hover' }, sx].flat()}>
    <Icon of={icon} sx={{ fontSize: 20, color: 'text.secondary', flex: 'none' }} />
    <Typography variant="body2" component="div" sx={{ minWidth: 0 }}>{children}</Typography>
  </Box>
);
