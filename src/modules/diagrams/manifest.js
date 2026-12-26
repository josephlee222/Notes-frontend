import SchemaOutlined from '@mui/icons-material/SchemaOutlined';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'diagrams',
  name: msg('Diagrams'),
  summary: msg('Draw diagrams from text in code blocks (Mermaid)'),
  Icon: SchemaOutlined,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: msg('Diagrams in notes show as their code'),
});
