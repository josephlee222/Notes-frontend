import SmartToyOutlined from '@mui/icons-material/SmartToyOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'ai',
  name: 'AI apps',
  summary: 'Connect AI apps to your notes, with interactive cards',
  Icon: SmartToyOutlined,
  category: 'ai',
  // Off until the person allows AI apps (Settings › AI apps is the same switch, with the apps and cards).
  offText: 'Let Claude and other AI apps use your notes',
});
