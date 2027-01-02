// The fonts to choose from, for the app and for notes. Only what the theme needs stands here, as it is there from the first
// frame: their files and the @font-face rules are in load.js, which is fetched when one is used.
//
//   name     as its makers call it
//   family   what comes first in the list of families
//   own      the app has files for it (load.js)
//   kind     what comes after it, for characters that it doesn't have: 'sans' (the default), 'serif' or 'mono'
import { WRITING } from '../i18n/writing';

export const FONTS = {
  roboto: { name: 'Roboto', family: 'Roboto, "Noto Sans"' },
  system: { name: 'System', family: '' },
  inter: { name: 'Inter', family: 'Inter', own: true },
  nunito: { name: 'Nunito', family: 'Nunito', own: true },
  atkinson: { name: 'Atkinson Hyperlegible', family: '"Atkinson Hyperlegible Next"', own: true },
  opendyslexic: { name: 'OpenDyslexic', family: 'OpenDyslexic', own: true },
  literata: { name: 'Literata', family: 'Literata', own: true, kind: 'serif' },
  jetbrains: { name: 'JetBrains Mono', family: '"JetBrains Mono"', own: true, kind: 'mono' },
  handwriting: { name: 'Patrick Hand', family: '"Patrick Hand"', own: true },
};
export const DEFAULT_FONT = 'roboto';
/** One that this version of the app has, whatever another one stored. */
export const knownFont = (id) => (Object.hasOwn(FONTS, id) ? id : DEFAULT_FONT);

const SYSTEM = { sans: 'system-ui, -apple-system, "Segoe UI", sans-serif', serif: 'ui-serif, Georgia, Cambria, "Times New Roman", serif', mono: 'ui-monospace, Menlo, Consolas, monospace' };
// (The sans-serif lists are in i18n/writing.js.)
const SERIF = { ja: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Serif JP"', 'zh-Hans': '"Songti SC", "Noto Serif CJK SC", "Noto Serif SC", SimSun', 'zh-Hant': '"Songti TC", "Noto Serif CJK TC", "Noto Serif TC", PMingLiU' };

/** The whole list of families for a font. lang: the app's language, whose characters get the shapes its readers expect. */
export function familiesOf(id, lang) {
  const { family, kind = 'sans' } = FONTS[knownFont(id)];
  return [family, kind === 'serif' ? SERIF[lang] : WRITING[lang]?.fonts, SYSTEM[kind]].filter(Boolean).join(', ');
}
/** The same for the font of notes, or '' where they have that of the app. */
export const noteFamilies = (id, lang) => (Object.hasOwn(FONTS, id) ? familiesOf(id, lang) : ''); // (it may also be one of a newer app)
