// What is in a note, in numbers: beside it, and in a window from its menu. What it shows: a panel and an entry in a note's menu, screens that are written in code, and a file of
// its own that both of them use.
import { newProject } from '../model/project.js';
import { part } from './make.js';
import { icon, inWords } from './written.js';

const WORDS = inWords(
  ['Note statistics', 'ノートの統計', '笔记统计', '筆記統計'],
  ['Words, characters, tasks and headings of a note', 'ノートの単語数、文字数、タスク、見出しがわかります', '笔记的词数、字符数、任务和标题', '筆記的字詞數、字元數、任務和標題'],
  ['Statistics', '統計', '统计', '統計'],
  ['Count words', '単語数を数える', '字数统计', '字數統計'],
  ['Words', '単語数', '词数', '字詞數'],
  ['Characters', '文字数', '字符数', '字元數'],
  ['To read', '読む時間', '阅读时间', '閱讀時間'],
  ['Tasks', 'タスク', '任务', '任務'],
  ['{done} of {tasks} done', '{tasks}件中{done}件完了', '已完成 {done} 项，共 {tasks} 项', '已完成 {done} 項，共 {tasks} 項'],
  ['Headings', '見出し', '标题', '標題'],
  ['Nothing is written in this note yet.', 'このノートにはまだ何も書かれていません。', '这条笔记还没有内容。', '這則筆記還沒有內容。'],
  ['This note is locked, so nothing can be counted.', 'このノートはロックされているため、数えられません。', '这条笔记已锁定，无法统计。', '這則筆記已鎖定，無法統計。'],
  ['{characters} characters, {amount(minutes, "minute")} to read', '{characters}文字、読む時間は{amount(minutes, "minute")}', '{characters} 个字符，阅读需 {amount(minutes, "minute")}', '{characters} 個字元，閱讀需要 {amount(minutes, "minute")}'],
  ['Copy', 'コピー', '复制', '複製'],
  ['{wordCount} words, {characters} characters', '{wordCount}単語、{characters}文字', '{wordCount} 个词，{characters} 个字符', '{wordCount} 個字詞，{characters} 個字元'],
  ['Copied', 'コピーしました', '已复制', '已複製'],
);

const COUNT = `
// Runs at first, for another note, and when its text was changed.
when.noteChange((note) => {
  // (A locked note has no text here.)
  Object.assign(data, statsOf(note.content || ''));
});
`;
const BESIDE = `import { data, when } from './kit.js';
import { statsOf } from './stats.js';
${COUNT}`;
// (${'t'}: or the test of the maker's translations takes what follows for a text of the maker.)
const IN_WINDOW = `import { copyText, data, part, t, when } from './kit.js';
import { statsOf } from './stats.js';
${COUNT}
when.pressed('copy', () => {
  copyText(${'t'}('{wordCount} words, {characters} characters'));
  part('copy').set({ text: t('Copied') });
});
`;
const STATS = `// Counts what is in a text. It knows nothing of notes or screens.
// So this is the place to try other ways of counting.
import { ceil, length, words } from './kit.js';

// What people read of it, without the signs of Markdown.
function readable(text) {
  return text
    // links and pictures: only their words
    .replace(/!?\\[([^\\]]*)\\]\\([^)]*\\)/g, '$1')
    // what stands before headings, quotes and lists
    .replace(/^[ \\t]*(?:#+|>|[-*+]|\\d+\\.)[ \\t]+(?:\\[[ xX]\\][ \\t]+)?/gm, '')
    // bold, italic and code
    .replace(/[*_~\`]+/g, '')
    .trim();
}

// In a minute people read about 230 words, or 500 characters of Japanese or Chinese.
function minutesFor(text) {
  const signs = /[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}]/gu;
  const many = length(text.match(signs));
  return ceil(many / 500 + words(text.replace(signs, ' ')) / 230);
}

// All the numbers, by the names of the data: { wordCount, characters, … }
export function statsOf(content) {
  const text = readable(content);
  // (In code a # is no heading.)
  const lines = content.replace(/^\`\`\`[^]*?^\`\`\`/gm, '').split('\\n');
  const tasks = lines.filter((line) => /^\\s*[-*+] \\[[ xX]\\] /.test(line));
  const headings = lines.map((line) => /^(#{1,6}) +(.+)/.exec(line)).filter(Boolean);
  return {
    wordCount: words(text),
    characters: length(text.replace(/\\n/g, '')),
    minutes: minutesFor(text),
    tasks: tasks.length,
    done: tasks.filter((line) => /\\[[xX]\\]/.test(line)).length,
    // Smaller headings stand further in.
    headings: headings.map(([, signs, title]) => {
      return '\\u2003'.repeat(signs.length - 1) + readable(title);
    }),
  };
}
`;
const COMMENTS = inWords(
  ['Runs at first, for another note, and when its text was changed.', '最初と、別のノートになったとき、本文が変わったときに動きます。', '刚打开、换成另一条笔记、内容改变时都会运行。', '剛開啟、換成另一則筆記、內容變更時都會執行。'],
  ['(A locked note has no text here.)', '（ロックされたノートの本文は、ここでは空です。）', '（已锁定的笔记在这里没有内容。）', '（已鎖定的筆記在這裡沒有內容。）'],
  ['Counts what is in a text. It knows nothing of notes or screens.', '文章の中身を数えます。ノートや画面とは関係がありません。', '统计一段文字里的内容，与笔记和界面无关。', '統計一段文字的內容，與筆記和畫面無關。'],
  ['So this is the place to try other ways of counting.', '別の数え方を試すなら、ここを変えてください。', '想试试别的统计方法，就改这里。', '想試試其他統計方式，就修改這裡。'],
  ['What people read of it, without the signs of Markdown.', '実際に読む部分だけにします（Markdownの記号を除く）。', '只留下人们读到的文字，去掉 Markdown 符号。', '只保留實際閱讀的文字，去掉 Markdown 符號。'],
  ['links and pictures: only their words', 'リンクと画像：言葉だけ', '链接和图片：只留文字', '連結和圖片：只保留文字'],
  ['what stands before headings, quotes and lists', '見出し、引用、リストの前の記号', '标题、引用和列表前面的符号', '標題、引用和清單前面的符號'],
  ['bold, italic and code', '太字、斜体、コード', '粗体、斜体和代码', '粗體、斜體和程式碼'],
  ['In a minute people read about 230 words, or 500 characters of Japanese or Chinese.', '1分間に読めるのは、英語なら約230語、日本語や中国語なら約500文字です。', '人们一分钟大约能读 230 个英文单词，或 500 个中文、日文字符。', '一分鐘大約能讀 230 個英文單字，或 500 個中文、日文字元。'],
  ['All the numbers, by the names of the data:', 'すべての数を、データと同じ名前で返します：', '所有数字，名称与数据相同：', '所有數字，名稱與資料相同：'],
  ['(In code a # is no heading.)', '（コードの中の#は見出しではありません。）', '（代码里的 # 不是标题。）', '（程式碼中的 # 不是標題。）'],
  ['Smaller headings stand further in.', '小さい見出しほど右に下げます。', '越小的标题缩进越多。', '越小的標題縮排越多。'],
);

const number = (name, text, label) => part('card', `${name}Card`, { gap: 'none' }, [part('text', `${name}Label`, { text: label, look: 'small' }), part('heading', `${name}Number`, { text, size: 'medium' })]);
const beside = {
  title: '',
  bar: [],
  parts: [
    part('text', 'locked', { text: 'This note is locked, so nothing can be counted.', look: 'quiet', showWhen: 'note.locked' }),
    part('text', 'nothing', { text: 'Nothing is written in this note yet.', look: 'quiet', showWhen: 'not note.locked and not characters' }),
    part('card', 'wordsCard', { look: 'filled', gap: 'none', showWhen: 'characters' }, [
      part('text', 'wordsNumber', { text: '{wordCount}', look: 'huge', align: 'center' }),
      part('text', 'wordsLabel', { text: 'Words', align: 'center' }),
    ]),
    part('row', 'more', { wrap: false, showWhen: 'characters' }, [
      number('characters', '{characters}', 'Characters'),
      number('minutes', '{amount(minutes, "minute")}', 'To read'),
    ]),
    part('card', 'tasksCard', { showWhen: 'tasks' }, [
      part('heading', 'tasksTitle', { text: 'Tasks', size: 'small' }),
      part('progress', 'tasksDone', { value: 'done', most: 'tasks', label: '{done} of {tasks} done' }),
    ]),
    part('card', 'headingsCard', { gap: 'small', showWhen: 'headings' }, [
      part('heading', 'headingsTitle', { text: 'Headings', size: 'small' }),
      part('list', 'headingList', { items: 'headings', look: 'plain', empty: '' }, [part('text', 'headingName', { text: '{item}' })]),
    ]),
  ],
};
const inWindow = {
  title: '',
  bar: [],
  parts: [
    part('text', 'lockedHere', { text: 'This note is locked, so nothing can be counted.', look: 'quiet', showWhen: 'note.locked' }),
    part('column', 'result', { align: 'center', showWhen: 'not note.locked' }, [
      part('text', 'bigLabel', { text: 'Words', look: 'quiet' }),
      part('text', 'big', { text: '{wordCount}', look: 'huge' }),
      part('text', 'rest', { text: '{characters} characters, {amount(minutes, "minute")} to read', look: 'quiet', align: 'center' }),
      part('button', 'copy', { text: 'Copy', icon: icon('ContentCopy'), look: 'tonal' }),
    ]),
  ],
};

export default function notestats() {
  const count = { kind: 'number', start: 0, keep: 'open' };
  const project = newProject({
    name: 'Note statistics',
    summary: 'Words, characters, tasks and headings of a note',
    color: '#00838f',
    icon: icon('Insights'),
    words: WORDS,
    data: { wordCount: count, characters: count, minutes: count, tasks: count, done: count, headings: { kind: 'list', start: [], keep: 'open' } },
    places: { panel: { title: 'Statistics', screens: ['beside'] }, action: { title: 'Count words', screens: ['inWindow'] } },
    screens: { beside, inWindow },
    logic: { beside: { use: 'code', blocks: null, text: BESIDE }, inWindow: { use: 'code', blocks: null, text: IN_WINDOW } },
    files: { 'stats.js': STATS },
  });
  return { project, comments: COMMENTS };
}
