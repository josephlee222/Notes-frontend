import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'attachments',
  name: msg('File attachments'),
  summary: msg('Attach files to notes and preview PDFs'),
  Icon: AttachFileRounded,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: msg('Files in notes show as plain links'),
});
