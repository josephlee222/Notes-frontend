import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'marketplace',
  name: msg('Template marketplace'),
  summary: msg('Browse templates other people shared, and share your own'),
  Icon: StorefrontOutlined,
  category: 'organise',
  requires: ['templates'],
  // For now the marketplace is the Browse tab of the Templates page (templates/Marketplace.jsx); it
  // becomes this module's own tab once pages can take tabs from other modules.
  routes: [{ path: '/marketplace', redirect: '/templates?tab=browse' }],
});
