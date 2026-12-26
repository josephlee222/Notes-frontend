import LockOutlined from '@mui/icons-material/LockOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'lock',
  name: msg('Locked notes'),
  summary: msg('Lock notes with a PIN or passphrase'),
  Icon: LockOutlined,
  category: 'content',
});
