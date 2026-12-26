import FunctionsRounded from '@mui/icons-material/FunctionsRounded';
import { msg } from '../../i18n/msg';
import { defineModule } from '../defineModule';

export default defineModule({
  id: 'math',
  name: msg('Maths'),
  summary: msg('Write formulas with LaTeX'),
  Icon: FunctionsRounded,
  category: 'content',
  // What notes show while the module is off (Settings › Features).
  offText: msg('Formulas in notes show as you typed them'),
});
