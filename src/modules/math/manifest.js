import FunctionsRounded from '@mui/icons-material/FunctionsRounded';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'math',
  name: 'Maths',
  summary: 'Write formulas with LaTeX',
  Icon: FunctionsRounded,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: 'Formulas in notes show as you typed them',
});
