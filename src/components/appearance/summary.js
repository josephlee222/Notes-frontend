// What Settings says about Appearance without opening it.
import { DEFAULTS } from '../../appearance';
import { commas, msg, t } from '../../i18n';
import { COLOR_NAMES } from '../../labels';
import { ACCENTS, accentHex } from '../../palette';

const THEME_NAMES = { system: msg('System default'), light: msg('Light', 'theme'), dark: msg('Dark', 'theme') };

/** Which of the accent colours it is: a name from ACCENTS, or 'custom'. */
export const accentId = (accent) => (Object.hasOwn(ACCENTS, accent) ? accent : accentHex(accent) === String(accent).toLowerCase() ? 'custom' : DEFAULTS.accent);

export function appearanceSummary({ theme, accent }) {
  const id = accentId(accent);
  if (id === DEFAULTS.accent) return t(THEME_NAMES[theme]);
  return commas([t(THEME_NAMES[theme]), id === 'custom' ? t('Custom colour') : t(COLOR_NAMES[id])]);
}

// (Not whether it is synced: that is no part of how the app looks. Turned on by Reset, it would send the reset to devices that
// this one was kept apart from.)
const LOOKS = Object.keys(DEFAULTS).filter((name) => name !== 'sync');
const looksOf = (look) => Object.fromEntries(LOOKS.map((name) => [name, look[name]]));
export const isReset = (look) => LOOKS.every((name) => look[name] === DEFAULTS[name]);
/** For setAppearance(): everything as at the start, and as it is now, to undo that. */
export const resetOf = () => looksOf(DEFAULTS);
export const keptOf = looksOf;
