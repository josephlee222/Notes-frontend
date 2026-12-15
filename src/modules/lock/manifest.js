import LockOutlined from '@mui/icons-material/LockOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'lock',
  name: 'Locked notes',
  summary: 'Lock notes with a PIN or passphrase',
  Icon: LockOutlined,
  category: 'content',
});
