import { AppBar, Badge, Box, Tab, Tabs } from '@mui/material';
import { Navigate, useSearchParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import Dashboard from './Dashboard';
import Admin from './Admin';
import MarketplaceAdmin from './admin/MarketplaceAdmin';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useOnline } from '../hooks';
import { num, t, tn } from '../i18n';
import Page from '../components/Page';
import ModulesAdmin from '../modules/ModulesAdmin';
import { useLoad } from '../useReset';

// One "Admin" destination with Dashboard, Users, Features and Marketplace tabs.
const TABS = ['dashboard', 'users', 'features', 'marketplace'];

// As wide as their words on a phone, and to be scrolled where these are long; four of the same width where there is room,
// but never narrower than their words (マーケットプレイス with the number of reports).
const TABS_SX = { maxWidth: 560, mx: 'auto', width: '100%', '& .MuiTab-root': { minWidth: { xs: 0, sm: 'max-content' }, px: { xs: 0.75, sm: 2 }, flex: { xs: '1 0 auto', sm: '1 0 0' } } };

// The tab's name, with how many templates people reported.
function MarketplaceLabel({ count }) {
  const name = t('Marketplace', { ctx: 'place' });
  if (!count) return name;
  return (
    <Box component="span" aria-label={tn(count, 'Marketplace, {n} reported template', 'Marketplace, {n} reported templates')} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      {name}
      <Badge badgeContent={num(count)} color="error" sx={{ '& .MuiBadge-badge': { position: 'static', transform: 'none' } }} />
    </Box>
  );
}

export default function AdminHub() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const reports = useLoad(!!user?.is_admin && online, () => Api.adminTemplates({ reported: true, perPage: 1 }).then((r) => r.total), []);
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'dashboard';
  if (!user?.is_admin) return <Navigate to="/" replace />;
  return (
    <Page
      header={
        <Box sx={{ position: 'sticky', top: 0, zIndex: 1100 }}>
          <TopBar title={t('Admin', { ctx: 'place' })} />
          <AppBar position="static" component="div" sx={{ viewTransitionName: 'none' }}>
            <Tabs value={tab} onChange={(_, v) => setParams(v === 'dashboard' ? {} : { tab: v }, { replace: true })} variant="scrollable" scrollButtons={false} sx={TABS_SX}>
              <Tab value="dashboard" label={t('Dashboard')} />
              <Tab value="users" label={t('Users')} />
              <Tab value="features" label={t('Features')} />
              <Tab value="marketplace" label={<MarketplaceLabel count={reports.data} />} />
            </Tabs>
          </AppBar>
        </Box>
      }
    >
      {tab === 'users' ? <Admin embedded /> : tab === 'features' ? <ModulesAdmin /> : tab === 'marketplace' ? <MarketplaceAdmin onChange={reports.reload} /> : <Dashboard embedded />}
    </Page>
  );
}
