import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'comments',
  name: msg('Comments'),
  summary: msg('Talk about a note with the people it is shared with'),
  Icon: ChatBubbleOutlineRounded,
  category: 'together',
});
