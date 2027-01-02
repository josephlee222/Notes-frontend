import { familiesOf, FONTS } from '../../fonts/list';
import { nameFont } from '../../fonts/names';
import { language, t } from '../../i18n';

/** The name of a font, in itself. 'app': for notes, the same as the app. sample: "Aa" instead of it. */
export default function FontName({ id, sample }) {
  if (id === 'app' && !sample) return t('Same as app');
  const own = id === 'system' ? familiesOf(id, language()) : FONTS[id] && nameFont(id);
  return <span style={{ fontFamily: own }}>{sample ? 'Aa' : id === 'system' ? t('System', { ctx: 'font' }) : FONTS[id].name}</span>; // i18n-ignore
}
