// A few words the first time that something is there. Once closed it stays away, on all devices.
import { Box, Button, Collapse, Typography } from '@mui/material';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import { t, useStored } from 'notes-kit/react';

/** <Hint id="layout" title={t('…')}>…</Hint> */
export function Hint({ id, title, children, sx }) {
  const { value, set, loading } = useStored('seen', {});
  return (
    <Collapse in={!loading && !value?.[id]} unmountOnExit appear={false}>
      <Box role="note" sx={[{ display: 'flex', gap: 1.5, p: 2, borderRadius: '16px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }, sx].flat()}>
        <LightbulbOutlined sx={{ fontSize: 22 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
          <Typography variant="body2" component="div" sx={{ mt: 0.25 }}>{children}</Typography>
          <Button size="small" color="inherit" onClick={() => set((all) => ({ ...all, [id]: true }))} sx={{ mt: 1, ml: -1 }}>
            {t('Got it')}
          </Button>
        </Box>
      </Box>
    </Collapse>
  );
}
