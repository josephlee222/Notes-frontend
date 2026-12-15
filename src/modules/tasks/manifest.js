import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'tasks',
  name: 'Tasks',
  summary: 'Checklist items from every note in one list, with due dates',
  Icon: TaskAltRounded,
  category: 'organise',
  enhances: ['calendar'],
  nav: [{ id: 'tasks', to: '/tasks', label: 'Tasks', Icon: TaskAltRounded, group: 'main', order: 30 }],
  routes: [{ path: '/tasks', load: () => import('./TasksPage'), preload: 20 }],
});
