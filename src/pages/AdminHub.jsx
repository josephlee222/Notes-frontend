import { AppBar, Badge, Box, Tab, Tabs } from '@mui/material';
import { Navigate, useSearchParams } from 'react-router-dom';
import TopBar from '../components/TopBar';
import Dashboard from './Dashboard';
import Admin from './Admin';
import MarketplaceAdmin from './admin/MarketplaceAdmin';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useOnline } from '../hooks';
import { num, t } from '../i18n';
import Page from '../components/Page';
import { AdminGallery, hasGallery } from '../modules/galleryAdmin';
import ModulesAdmin from '../modules/ModulesAdmin';
import { useLoad } from '../useReset';

// One "Admin" destination with Dashboard, Users, Features and Marketplace tabs.
const TABS = ['dashboard', 'users', 'features', 'marketplace'];

// As wide as their words on a phone, and to be scrolled where these are long; four of the same width where there is room,
// but never narrower than their words (マーケットプレイス with the number of reports).
const TABS_SX = { maxWidth: 560, mx: 'auto', width: '100%', '& .MuiTab-root': { minWidth: { xs: 0, sm: 'max-content' }, px: { xs: 0.75, sm: 2 }, flex: { xs: '1 0 auto', sm: '1 0 0' } } };

// A tab's name, with how many things wait there, and both in words.
function Label({ name, count, words, color }) {
  if (!count) return name;
  return (
    <Box component="span" aria-label={words} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
      {name}
      <Badge badgeContent={num(count)} color={color} sx={{ '& .MuiBadge-badge': { position: 'static', transform: 'none' } }} />
    </Box>
  );
}

export default function AdminHub() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const online = useOnline();
  const galleries = !!user?.modules?.some((m) => hasGallery(m.custom));
  const reports = useLoad(!!user?.is_admin && online, () => Promise.all([Api.adminTemplates({ reported: true, perPage: 1 }), galleries && AdminGallery.list({ which: 'reported', perPage: 1 })]), [galleries]);
  const reported = (reports.data || []).reduce((sum, list) => sum + (list ? list.total : 0), 0);
  const asks = user?.asks_waiting || 0;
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
              <Tab value="features" label={<Label name={t('Features')} count={asks} words={t('{name}, {n} waiting', { name: t('Features'), n: num(asks) })} color="accent" />} />
              <Tab value="marketplace" label={<Label name={t('Marketplace', { ctx: 'place' })} count={reported} words={t('{name}, {n} reported', { name: t('Marketplace', { ctx: 'place' }), n: num(reported) })} color="error" />} />
            </Tabs>
          </AppBar>
        </Box>
      }
    >
      {tab === 'users' ? <Admin embedded /> : tab === 'features' ? <ModulesAdmin /> : tab === 'marketplace' ? <MarketplaceAdmin galleries={galleries} onChange={reports.reload} /> : <Dashboard embedded />}
    </Page>
  );
}
