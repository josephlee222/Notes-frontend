// The words that the parts of made modules have themselves, besides those of the kit. (Those of the large parts are in parts/moreWords.js.)
// 'Nothing here yet' is what 'No items' was in 2.0.0: lists in projects from then have it.
export const WORDS = {
  en: {},
  ja: {
    OK: 'OK',
    Yes: 'はい',
    No: 'いいえ',
    Decrease: '減らす',
    Increase: '増やす',
    Choose: '選択してください',
    Loading: '読み込み中',
    Progress: '進行状況',
    Number: '数値',
    Other: 'その他',
    'No items': '項目はありません',
    'Nothing here yet': 'まだ何もありません',
    "Something in this module didn't work.": 'このモジュールの処理でエラーが発生しました。',
  },
  'zh-Hans': {
    OK: '确定',
    Yes: '是',
    No: '否',
    Decrease: '减少',
    Increase: '增加',
    Choose: '请选择',
    Loading: '正在加载',
    Progress: '进度',
    Number: '数字',
    Other: '其他',
    'No items': '没有项目',
    'Nothing here yet': '这里还什么都没有',
    "Something in this module didn't work.": '此模块的操作未能完成。',
  },
  'zh-Hant': {
    OK: '確定',
    Yes: '是',
    No: '否',
    Decrease: '減少',
    Increase: '增加',
    Choose: '請選擇',
    Loading: '載入中',
    Progress: '進度',
    Number: '數字',
    Other: '其他',
    'No items': '沒有項目',
    'Nothing here yet': '這裡還沒有內容',
    "Something in this module didn't work.": '這個模組執行時發生問題。',
  },
};

const more = {};
/** Adds words in the same shape: parts/more.js does it with those of the large parts. */
export const addWords = (words) => Object.assign(more, words);
/** All words in a language that are there. */
export const wordsIn = (language) => ({ ...WORDS[language], ...more[language] });
