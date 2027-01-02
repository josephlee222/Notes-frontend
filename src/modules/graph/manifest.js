import HubOutlined from '@mui/icons-material/HubOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'graph',
  name: msg('Graph'),
  summary: msg('View links between notes as a map'),
  Icon: HubOutlined,
  category: 'explore',
  nav: [{ id: 'graph', to: '/graph', label: msg('Graph'), Icon: HubOutlined, group: 'more', order: 70 }],
  routes: [{ path: '/graph', load: () => import('./GraphPage'), preload: 70 }],
});
