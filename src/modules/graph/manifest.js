import HubOutlined from '@mui/icons-material/HubOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'graph',
  name: 'Graph',
  summary: 'A map of how your notes link to each other',
  Icon: HubOutlined,
  category: 'explore',
  nav: [{ id: 'graph', to: '/graph', label: 'Graph', Icon: HubOutlined, group: 'more', order: 70 }],
  routes: [{ path: '/graph', load: () => import('./GraphPage'), preload: 70 }],
});
