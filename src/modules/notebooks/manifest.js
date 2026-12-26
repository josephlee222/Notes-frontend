import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'notebooks',
  name: msg('Public notebooks'),
  summary: msg('Publish a label as a notebook anyone can read'),
  Icon: PublicOutlined,
  category: 'explore',
});
