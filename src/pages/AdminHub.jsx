import { AppBar, Box, Tab, Tabs } from '@mui/material';
import { Navigate, useSearchParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import Dashboard from './Dashboard';
import Admin from './Admin';
import { useAuth } from '../AuthContext';
import Page from '../components/Page';

// One "Admin" destination with Dashboard and Users tabs.
export default function AdminHub() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'users' ? 'users' : 'dashboard';
  if (!user?.is_admin) return <Navigate to="/" replace />;
  return (
    <Page
      header={
        <Box sx={{ position: 'sticky', top: 0, zIndex: 1100 }}>
          <TopBar title="Admin" />
          <AppBar position="static" component="div" sx={{ viewTransitionName: 'none' }}>
            <Tabs value={tab} onChange={(_, v) => setParams(v === 'users' ? { tab: 'users' } : {}, { replace: true })} variant="fullWidth" sx={{ maxWidth: 560, mx: 'auto', width: '100%' }}>
              <Tab value="dashboard" label="Dashboard" />
              <Tab value="users" label="Users" />
            </Tabs>
          </AppBar>
        </Box>
      }
    >
      {tab === 'users' ? <Admin embedded /> : <Dashboard embedded />}
    </Page>
  );
}
