import SchemaOutlined from '@mui/icons-material/SchemaOutlined';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'diagrams',
  name: 'Diagrams',
  summary: 'Draw diagrams from text in code blocks (Mermaid)',
  Icon: SchemaOutlined,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: 'Diagrams in notes show as their code',
});
