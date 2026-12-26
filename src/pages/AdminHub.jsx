import { AppBar, Box, Tab, Tabs } from '@mui/material';
import { Navigate, useSearchParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import Dashboard from './Dashboard';
import Admin from './Admin';
import { useAuth } from '../AuthContext';
import { t } from '../i18n';
import Page from '../components/Page';
import ModulesAdmin from '../modules/ModulesAdmin';

// One "Admin" destination with Dashboard, Users and Features tabs.
const TABS = ['dashboard', 'users', 'features'];
export default function AdminHub() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'dashboard';
  if (!user?.is_admin) return <Navigate to="/" replace />;
  return (
    <Page
      header={
        <Box sx={{ position: 'sticky', top: 0, zIndex: 1100 }}>
          <TopBar title={t('Admin', { ctx: 'place' })} />
          <AppBar position="static" component="div" sx={{ viewTransitionName: 'none' }}>
            <Tabs value={tab} onChange={(_, v) => setParams(v === 'dashboard' ? {} : { tab: v }, { replace: true })} variant="fullWidth" sx={{ maxWidth: 560, mx: 'auto', width: '100%' }}>
              <Tab value="dashboard" label={t('Dashboard')} />
              <Tab value="users" label={t('Users')} />
              <Tab value="features" label={t('Features')} />
            </Tabs>
          </AppBar>
        </Box>
      }
    >
      {tab === 'users' ? <Admin embedded /> : tab === 'features' ? <ModulesAdmin /> : <Dashboard embedded />}
    </Page>
  );
}
