import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'calendar',
  name: msg('Calendar'),
  summary: msg('Reminders and due tasks laid out by month'),
  category: 'organise',
  enhances: ['reminders', 'tasks'],
  nav: [{ id: 'calendar', to: '/calendar', label: msg('Calendar'), Icon: CalendarMonthOutlined, group: 'main', order: 40 }],
  routes: [{ path: '/calendar', load: () => import('./CalendarPage'), preload: 30 }],
});
