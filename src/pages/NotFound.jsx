import { Box, Button, Typography } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import TopBar from '../components/TopBar';
import Page from '../components/Page';

// Shown for links that don't lead anywhere, instead of quietly landing on the notes list.
export default function NotFound() {
  const nav = useNavigate();
  const loc = useLocation();
  return (
    <Page header={<TopBar title="Page not found" />}>
      <Box sx={{ maxWidth: 420, mx: 'auto', px: 3, pt: 10, textAlign: 'center' }}>
        <SearchOffRounded sx={{ fontSize: 64, color: 'text.disabled' }} />
        <Typography variant="h6" sx={{ mt: 2, fontWeight: 600 }}>
          This page doesn&apos;t exist
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
          Nothing lives at <Box component="code" sx={{ fontSize: 14 }}>{loc.pathname}</Box>. The link may be old or mistyped.
        </Typography>
        <Button variant="contained" disableElevation onClick={() => nav('/', { replace: true })} sx={{ mt: 3, borderRadius: 99, px: 3 }}>
          Go to notes
        </Button>
      </Box>
    </Page>
  );
}
