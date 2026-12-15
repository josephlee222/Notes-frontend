import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'media',
  name: 'Voice notes and drawing',
  summary: 'Record voice notes and draw pictures',
  Icon: MicNoneOutlined,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: 'Recordings in notes show as plain links; drawings stay as pictures',
});
