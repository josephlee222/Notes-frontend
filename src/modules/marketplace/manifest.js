import { defineModule } from '../defineModule';

export default defineModule({
  id: 'marketplace',
  name: 'Template marketplace',
  summary: 'Browse templates other people shared, and share your own',
  category: 'organise',
  requires: ['templates'],
  // For now the marketplace is the Browse tab of the Templates page (templates/Marketplace.jsx); it
  // becomes this module's own tab once pages can take tabs from other modules.
  routes: [{ path: '/marketplace', redirect: '/templates?tab=browse' }],
});
