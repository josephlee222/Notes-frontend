// The languages the app speaks. To add one: add it here, run `npm run i18n -- --write` to make its file in
// locales/ with every text to translate, and fill that in. README.md has the details.
//
//   id        BCP 47 tag; also goes on <html lang>, which decides how shared Chinese characters are drawn
//   name      in the language itself
//   fonts     system fonts for its script, used after Roboto (which has Latin, Greek and Cyrillic only)
//   css       how the app's own texts wrap (notes and cards don't take it, see theme.js)
//   tasksNote title of the note that quick add on the Tasks page writes to (TASKS_NOTE_TITLES in the backend)
//   load      its texts; English needs none, as the English text in the code is the key
const AUTOSPACE = { textAutospace: 'normal' }; // a gap beside Latin names and digits that have no space there

export const LANGUAGES = [
  { id: 'en', name: 'English', tasksNote: 'Tasks' },
  {
    id: 'ja',
    name: '日本語',
    tasksNote: 'タスク',
    fonts: '"Noto Sans JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo',
    css: { wordBreak: 'auto-phrase' }, // lines end between phrases, not inside a word (Chromium; ignored elsewhere)
    load: () => import('./locales/ja.json'),
  },
  {
    id: 'zh-Hans',
    name: '简体中文',
    tasksNote: '任务',
    fonts: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei"',
    css: AUTOSPACE,
    load: () => import('./locales/zh-Hans.json'),
  },
  {
    id: 'zh-Hant',
    name: '繁體中文',
    tasksNote: '任務',
    fonts: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei UI", "Microsoft JhengHei"',
    css: AUTOSPACE,
    load: () => import('./locales/zh-Hant.json'),
  },
];

export const languageOf = (id) => LANGUAGES.find((l) => l.id === id) || null;

// The language and script a tag stands for: zh-TW, zh-HK and zh-Hant are all Traditional Chinese, zh and
// zh-SG are Simplified, en-GB is English.
function script(tag) {
  try {
    const l = new Intl.Locale(tag).maximize();
    return `${l.language}-${l.script}`;
  } catch {
    return null; // not a language tag
  }
}

/** The app's language for a browser language tag, or null. */
export function matchLanguage(tag) {
  const want = tag && script(tag);
  return (want && LANGUAGES.find((l) => script(l.id) === want)?.id) || null;
}

/** The first language in the browser's list that the app speaks, else English. */
export function pickLanguage(tags) {
  for (const tag of tags || []) {
    const id = matchLanguage(tag);
    if (id) return id;
  }
  return 'en';
}
