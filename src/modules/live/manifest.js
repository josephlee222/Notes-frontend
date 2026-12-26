import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'live',
  name: msg('Live editing'),
  summary: msg('Edit shared notes together and see each other typing'),
  Icon: GroupsOutlined,
  category: 'together',
  // A shared note follows its owner's switch, so this covers notes you own.
  offText: msg('Your shared notes merge edits when saved instead'),
});
