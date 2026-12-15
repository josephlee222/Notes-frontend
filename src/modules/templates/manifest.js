import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'templates',
  name: 'Templates',
  summary: 'Start new notes from notes you saved as templates',
  Icon: DashboardCustomizeOutlined,
  category: 'organise',
  nav: [
    // The marketplace is a tab of this page, so its old address keeps Templates highlighted.
    { id: 'templates', to: '/templates', also: ['/marketplace'], label: 'Templates', Icon: DashboardCustomizeOutlined, group: 'more', order: 80 },
  ],
  routes: [{ path: '/templates', load: () => import('./TemplatesPage'), preload: 60 }],
});
