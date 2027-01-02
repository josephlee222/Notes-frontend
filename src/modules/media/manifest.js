import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'media',
  name: msg('Voice notes and drawing'),
  summary: msg('Record voice notes and draw'),
  Icon: MicNoneOutlined,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: msg('Recordings show as plain links, drawings as images'),
});
