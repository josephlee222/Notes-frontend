import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'live',
  name: 'Live editing',
  summary: 'Edit shared notes together and see each other typing',
  Icon: GroupsOutlined,
  category: 'together',
  // A shared note follows its owner's switch, so this covers notes you own.
  offText: 'Your shared notes merge edits when saved instead',
});
