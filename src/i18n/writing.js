// How a language is written, where that isn't like English. Apart from languages.js, which brings the app's texts along, so
// that modules can have it too (module-sdk/kit/).
//
//   fonts     system fonts for its script, used after Roboto (which has Latin, Greek and Cyrillic only)
//   css       how the app's own texts wrap (notes and cards don't take it, see look.js)

// Without spaces to break at, a text's last character or two easily end up on a line of their own (textWrap).
const CHINESE = { textWrap: 'pretty', textAutospace: 'normal' }; // and a gap beside names and digits that have no space

export const WRITING = {
  ja: {
    fonts: '"Noto Sans JP", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo',
    css: { textWrap: 'pretty', wordBreak: 'auto-phrase' }, // lines end between phrases, not inside a word
  },
  'zh-Hans': { fonts: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei"', css: CHINESE },
  'zh-Hant': { fonts: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei UI", "Microsoft JhengHei"', css: CHINESE },
};
