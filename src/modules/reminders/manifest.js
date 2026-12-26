import AlarmOutlined from '@mui/icons-material/AlarmOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'reminders',
  name: msg('Reminders'),
  summary: msg('Get notified about a note at a time you pick'),
  category: 'organise',
  // The Reminders view is a view of the notes list, so it has a menu item but no page of its own.
  nav: [{ id: 'reminders', to: '/?view=reminders', label: msg('Reminders'), Icon: AlarmOutlined, group: 'main', order: 20 }],
});
