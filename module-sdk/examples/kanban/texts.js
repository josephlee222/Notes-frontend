// The module's words in the app's other languages, each fetched only where it is spoken. The English text is the key.
export const texts = {
  ja: () => import('./texts-ja.js'),
  'zh-Hans': () => import('./texts-zh-Hans.js'),
  'zh-Hant': () => import('./texts-zh-Hant.js'),
};
