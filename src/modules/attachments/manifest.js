import AttachFileRounded from '@mui/icons-material/AttachFileRounded';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'attachments',
  name: 'File attachments',
  summary: 'Attach files to notes and preview PDFs',
  Icon: AttachFileRounded,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: 'Files in notes show as plain links',
});
