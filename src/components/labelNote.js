import { LABEL_MAX } from '../notes';
import { num, t } from '../i18n';

/** What to say under a field for a label once it gets near the most characters a label can have; until then ''. The
 *  field itself takes no more (maxLength: LABEL_MAX). */
export const labelNote = (text) =>
  text.length > LABEL_MAX - 30 ? t('{n} of {max} characters, with everything it is nested under', { n: num(text.length), max: num(LABEL_MAX) }) : '';
