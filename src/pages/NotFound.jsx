import { Box, Button, Typography } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import TopBar from '../components/TopBar';
import Page from '../components/Page';
import { t, tx } from '../i18n';

// Shown for links that don't lead anywhere, instead of quietly landing on the notes list.
export default function NotFound() {
  const nav = useNavigate();
  const loc = useLocation();
  return (
    <Page header={<TopBar title={t('Page not found')} />}>
      <Box sx={{ maxWidth: 420, mx: 'auto', px: 3, pt: 10, textAlign: 'center' }}>
        <SearchOffRounded sx={{ fontSize: 64, color: 'text.disabled' }} />
        <Typography variant="h6" sx={{ mt: 2, fontWeight: 600 }}>
          {t("This page doesn't exist")}
        </Typography>
        <Typography color="textSecondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
          {tx('Nothing lives at {path}. The link may be old or mistyped.', { path: <Box component="code" sx={{ fontSize: '0.875rem' }}>{loc.pathname}</Box> })}
        </Typography>
        <Button variant="contained" disableElevation onClick={() => nav('/', { replace: true })} sx={{ mt: 3, borderRadius: 99, px: 3 }}>
          {t('Go to notes')}
        </Button>
      </Box>
    </Page>
  );
}
