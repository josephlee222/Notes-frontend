import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'comments',
  name: msg('Comments'),
  summary: msg('Discuss notes with collaborators'),
  Icon: ChatBubbleOutlineRounded,
  category: 'together',
});
