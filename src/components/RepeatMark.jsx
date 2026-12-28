import Repeat from '@mui/icons-material/Repeat';
import { t } from '../i18n';

const SX = { fontSize: '1.1em', ml: '4px', verticalAlign: '-0.2em', color: 'text.secondary' };
/** The small mark behind the time of a reminder that repeats. how: the words for its rule, where they are at hand. */
export default function RepeatMark({ how }) {
  return <Repeat titleAccess={how || t('Repeats')} sx={SX} />;
}
