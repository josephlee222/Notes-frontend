import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'tasks',
  name: msg('Tasks'),
  summary: msg('View checklist items from all notes, with due dates'),
  Icon: TaskAltRounded,
  category: 'organise',
  enhances: ['calendar'],
  nav: [{ id: 'tasks', to: '/tasks', label: msg('Tasks'), Icon: TaskAltRounded, group: 'main', order: 30 }],
  routes: [{ path: '/tasks', load: () => import('./TasksPage'), preload: 20 }],
});
