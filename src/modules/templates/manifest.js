import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'templates',
  name: msg('Templates'),
  summary: msg('Start new notes from notes you saved as templates'),
  Icon: DashboardCustomizeOutlined,
  category: 'organise',
  nav: [
    // The marketplace is a tab of this page, so its old address keeps Templates highlighted.
    { id: 'templates', to: '/templates', also: ['/marketplace'], label: msg('Templates'), Icon: DashboardCustomizeOutlined, group: 'more', order: 80 },
  ],
  routes: [{ path: '/templates', load: () => import('./TemplatesPage'), preload: 60 }],
});
