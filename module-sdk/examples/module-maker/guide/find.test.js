import { beforeAll, describe, expect, it } from 'vitest';
import { addImport } from '../code/imports.js';
import { newProject } from '../model/project.js';
import uiJa from '../texts-ja.js';
import uiHans from '../texts-zh-Hans.js';
import uiHant from '../texts-zh-Hant.js';
import { CHAPTERS, ENTRIES, entryOf } from './data/index.js';
import { putExample, targetOf, usesOf, wholeOf, withExample } from './example.js';
import { briefOf, inlineOf, nameOf } from './entry.js';
import { byChapter, makeIndex, marks, near, termsOf } from './find.js';
import * as spokenJa from './find-ja.js';
import * as spokenHans from './find-zh-Hans.js';
import * as spokenHant from './find-zh-Hant.js';
import { piecesOf } from './highlight.js';
import ja from './texts-ja.js';
import hans from './texts-zh-Hans.js';
import hant from './texts-zh-Hant.js';
import { readable } from './words.js';

describe('the search', () => {
  let index;
  const ids = (query) => index.find(query).found.map(({ entry }) => entry.id);
  const first = (query, n = 1) => ids(query).slice(0, n);
  beforeAll(() => {
    index = makeIndex(ENTRIES, { chapters: CHAPTERS, words: readable });
  });

  it('finds by name, the name first', () => {
    expect(first('notes.create')).toEqual(['notes.create']);
    expect(first('notes.create(')).toEqual(['notes.create']);
    expect(first('notes create')).toEqual(['notes.create']);
    expect(first('create')).toEqual(['notes.create']);
    expect(first('toast', 2).sort()).toEqual(['toast', 'ui.toast']);
    expect(first('updatemany')).toEqual(['notes.updateMany']);
    expect(first('many')).toEqual(['notes.updateMany']);
    expect(first('rou')).toEqual(['round']);
    expect(first('no_click')).toEqual(['error:no_click']);
    expect(first('data')).toEqual(['data']);
  });
  it('finds by plain words', () => {
    const has = (query, id, n = 8) => expect(first(query, n), query).toContain(id);
    has('save', 'storage.set', 10);
    has('timer', 'when.every');
    has('delete', 'storage.delete');
    has('picture', 'uploads.add');
    has('dark mode', 'theme');
    has('random number', 'random');
    has('button', 'parts.button');
    has('translate', 'tip-languages');
    has('undo', 'toast', 12);
    has('how many calls', 'limits-calls');
    has('localStorage', 'sandbox');
    has('clipboard', 'copyText');
    has('is pressed', 'when.pressed');
    has('open a note', 'ui.openNote');
    has('how do I save something', 'data', 1);
    has('how do I make a button', 'parts.button', 3);
    has('add to a note', 'notes.change', 2);
    has('are you sure', 'confirm', 2);
    has('ask the user', 'ask', 2);
    has('too many requests', 'error:rate_limited');
    has('play a sound', 'sandbox');
  });
  it('allows a slip of the pen', () => {
    expect(first('tosat', 2)).toContain('toast');
    expect(first('notes.craete')).toEqual(['notes.create']);
    expect(first('pciture', 6)).toContain('parts.picture');
    expect(first('storge', 6).some((id) => id.startsWith('storage'))).toBe(true);
    expect(index.find('tosat').terms).toEqual(['toast']);
    expect(near('abcd', 'abdc')).toBe(true);
    expect(near('cat', 'car')).toBe(false);
  });
  it('finds nothing for nothing and for nonsense', () => {
    expect(ids('')).toEqual([]);
    expect(ids('  . ')).toEqual([]);
    expect(ids('qqqxzzz')).toEqual([]);
  });
  it('finds in the language that is spoken, too', () => {
    const words = { 'Makes a new note. Gives it back, with its id.': '新しいノートを作ります。', Toasts: 'トースト' };
    const own = makeIndex([{ id: 'notes.create', kind: 'method', code: 'await notes.create(fields)', text: 'Makes a new note. Gives it back, with its id.', chapter: 'x' }, { id: 'toast', kind: 'command', code: 'toast(text)', text: 'Says something.', chapter: 'x' }], { translate: (text) => words[text] || text });
    expect(own.find('ノート').found.map(({ entry }) => entry.id)).toEqual(['notes.create']);
    expect(own.find('作ります').found.map(({ entry }) => entry.id)).toEqual(['notes.create']);
    expect(own.find('makes').found).toHaveLength(1);
  });
  it('is quick', () => {
    const queries = ['n', 'no', 'notes', 'save a picture', 'pciture', 'qqqxzzz', 'how do I keep data'];
    const before = performance.now();
    for (let i = 0; i < 5; i++) queries.forEach((query) => index.find(query));
    expect((performance.now() - before) / (5 * queries.length)).toBeLessThan(25);
  });
  it('puts the chapter with the best one first', () => {
    const groups = byChapter(index.find('save').found);
    expect(groups.length).toBeGreaterThan(2);
    expect(new Set(groups.map(({ chapter }) => chapter)).size).toBe(groups.length);
    expect(byChapter(index.find('notes.create').found)[0].chapter).toBe('the-notes');
  });
  it('marks what was found', () => {
    const marked = (text, query) => marks(text, termsOf(query)).map(([from, to]) => text.slice(from, to));
    expect(marked('Saves a value under a name', 'save')).toEqual(['Save']);
    expect(marked('notes.updateMany', 'many')).toEqual(['Many']);
    expect(marked('Is this it?', 'is')).toEqual([]);
    expect(marked('The end', 'e')).toEqual([]);
    expect(marked('ノートを作る', 'ノート')).toEqual(['ノート']);
    expect(marked('notes.create', 'notes.create')).toEqual(['notes', 'create']);
  });
});

describe('the search in Japanese', () => {
  let index;
  const ids = (query, n = 5) => index.find(query).found.slice(0, n).map(({ entry }) => entry.id);
  beforeAll(() => {
    index = makeIndex(ENTRIES, { chapters: CHAPTERS, words: readable, translate: (text) => (text ? ja[text] || uiJa[text] || text : ''), spoken: spokenJa });
  });

  it('answers a plain question', () => {
    const has = (query, id, n = 3) => expect(ids(query, n), query).toContain(id);
    has('保存', 'data');
    has('データを保存する方法', 'data-places');
    has('ノートを作るには', 'notes.create', 1);
    has('ノートに追記したい', 'notes.change', 1);
    has('ノートを検索するには', 'notes.list');
    has('ノートを開く', 'ui.openNote', 1);
    has('ボタンを押したとき', 'when.pressed');
    has('画像を追加したい', 'uploads.add');
    has('ダークモード', 'theme');
    has('タイマーを使いたい', 'parts.timer', 1);
    has('タイマー', 'parts.timer', 1);
    has('カレンダー', 'parts.calendar', 1);
    has('リストを並べ替える', 'sorted', 1);
    has('画面を切り替える', 'go', 1);
    has('翻訳するには', 'tip-languages');
    has('クリップボードにコピー', 'copyText', 1);
    has('本当に削除しますか', 'confirm', 1);
    has('音を鳴らす', 'sandbox', 1);
    has('四捨五入', 'round', 1);
    has('もし', 'if', 1);
    has('うまく動かない', 'tip-errors', 1);
    has('データの中身を見たい', 'watch-it-run');
    has('localStorageは使える?', 'sandbox', 1);
    has('リマインダーを設定', 'notes.update');
  });
  it('knows a word with another end, and words that stand together', () => {
    for (const query of ['パーツを隠す', 'パーツを隠したい', 'パーツの隠し方']) expect(ids(query, 1), query).toEqual(['part.hide']);
    expect(ids('画像追加')).toEqual(expect.arrayContaining(['uploads.add', 'tip-pictures']));
    expect(ids('サイドパネル', 1)).toEqual(['places.panel']);
  });
  it('leaves out what is nowhere, and allows a slip of the pen', () => {
    expect(ids('ラーメンのタイマー')).toEqual(ids('タイマー'));
    expect(ids('タイマー')).toEqual(expect.arrayContaining(['when.done', 'part.start']));
    expect(ids('スクロウルする方法', 2)).toContain('reveal');
    expect(index.find('スクロウルする方法').terms).toEqual(['スクロール']);
    expect(ids('ぽぽぽ')).toEqual([]);
  });
  it('still finds by name and in English', () => {
    expect(ids('notes.create', 1)).toEqual(['notes.create']);
    expect(ids('notes.createの使い方', 1)).toEqual(['notes.create']);
    expect(ids('dark mode')).toContain('theme');
  });
  it('marks the words that were asked for', () => {
    const marked = (text, query) => marks(text, index.find(query).terms).map(([from, to]) => text.slice(from, to));
    expect(marked('新しいノートを作ります。ノートの動作。作った日。', 'ノートを作る')).toEqual(['ノートを作', 'ノート', '作']);
    expect(marked('ボタンが押されたとき', 'ボタンを押した')).toEqual(['ボタン', '押']);
  });
  it('is quick', () => {
    const queries = ['ノ', 'ノート', 'データを保存する方法', '画像追加', 'スクロウル', 'ボタンの色を変えたい'];
    const before = performance.now();
    for (let i = 0; i < 5; i++) queries.forEach((query) => index.find(query));
    expect((performance.now() - before) / (5 * queries.length)).toBeLessThan(40);
  });
  it('has words only for what the entries are found by', () => {
    const all = new Set(ENTRIES.flatMap(({ find = '' }) => find.toLowerCase().split(/\s+/)));
    expect(Object.keys(spokenJa.FIND).filter((word) => !all.has(word))).toEqual([]);
  });
});

describe('the search in Traditional Chinese', () => {
  let index;
  const ids = (query, n = 5) => index.find(query).found.slice(0, n).map(({ entry }) => entry.id);
  beforeAll(() => {
    index = makeIndex(ENTRIES, { chapters: CHAPTERS, words: readable, translate: (text) => (text ? hant[text] || uiHant[text] || text : ''), spoken: spokenHant });
  });

  it('answers a plain question', () => {
    const has = (query, id, n = 3) => expect(ids(query, n), query).toContain(id);
    has('怎麼儲存資料', 'data', 1);
    has('如何刪除項目', 'lists-of-things', 1);
    has('按鈕按下時要做什麼', 'when.pressed');
    has('圖片怎麼上傳', 'uploads.add');
    has('新增筆記', 'notes.create', 1);
    has('怎麼在筆記後面加上文字', 'notes.change', 1);
    has('搜尋筆記', 'notes.list', 1);
    has('深色模式', 'theme');
    has('計時器', 'parts.timer', 1);
    has('計時器', 'when.done');
    has('定期執行', 'when.every', 1);
    has('每天重設', 'when.newDay');
    has('開啟另一個畫面', 'go');
    has('刪除前要先確認', 'confirm', 1);
    has('複製到剪貼簿', 'copyText', 1);
    has('隨機數字', 'random', 1);
    has('四捨五入', 'round', 1);
    has('清單排序', 'sorted', 1);
    has('翻譯', 'tip-languages');
    has('播放聲音', 'sandbox', 1);
    has('快速鍵', 'with-keys');
    has('為什麼會失敗', 'error-codes', 1);
    has('側邊面板', 'places.panel');
  });
  it('cuts a question by the words it knows, however it is put', () => {
    for (const query of ['隱藏元件', '怎麼隱藏元件', '我想要隱藏一個元件', '元件要怎麼隱藏呢']) expect(ids(query, 1), query).toEqual(['part.hide']);
    expect(index.find('要怎麼把圖片上傳').terms.slice(1)).toEqual(['圖片', '上傳']);
    expect(ids('上傳圖片').sort()).toEqual(ids('圖片怎麼上傳').sort());
  });
  it('leaves out what says nothing, and finds nothing for nonsense', () => {
    expect(ids('toast 怎麼用', 2).sort()).toEqual(['toast', 'ui.toast']);
    expect(ids('notes.create 怎麼用', 1)).toEqual(['notes.create']);
    expect(ids('麒麟鳳凰')).toEqual([]);
  });
  it('still finds by name and in English', () => {
    expect(ids('notes.create', 1)).toEqual(['notes.create']);
    expect(ids('dark mode')).toContain('theme');
  });
  it('marks the words that were asked for', () => {
    const marked = (text, query) => marks(text, index.find(query).terms).map(([from, to]) => text.slice(from, to));
    expect(marked('建立新筆記，並傳回這則筆記。', '怎麼建立筆記')).toEqual(['建立', '筆記', '筆記']);
  });
  it('is quick', () => {
    const queries = ['筆', '筆記', '怎麼儲存資料', '怎麼在筆記後面加上文字', '麒麟鳳凰', '按鈕的顏色可以改嗎'];
    const before = performance.now();
    for (let i = 0; i < 5; i++) queries.forEach((query) => index.find(query));
    expect((performance.now() - before) / (5 * queries.length)).toBeLessThan(40);
  });
  it('has words only for what the entries are found by, or named', () => {
    const all = new Set(ENTRIES.flatMap(({ id, code = '', find = '' }) => [...find.toLowerCase().split(/\s+/), ...`${id} ${code}`.replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z\d]+/)]));
    expect(Object.keys(spokenHant.FIND).filter((word) => !all.has(word))).toEqual([]);
  });
});

describe('the search in Simplified Chinese', () => {
  let index;
  const ids = (query, n = 5) => index.find(query).found.slice(0, n).map(({ entry }) => entry.id);
  beforeAll(() => {
    index = makeIndex(ENTRIES, { chapters: CHAPTERS, words: readable, translate: (text) => (text ? hans[text] || uiHans[text] || text : ''), spoken: spokenHans });
  });

  it('answers a plain question', () => {
    const has = (query, id, n = 3) => expect(ids(query, n), query).toContain(id);
    has('怎么保存数据', 'data', 1);
    has('数据存在哪里', 'data-places');
    has('怎么新建一条笔记', 'notes.create', 1);
    has('在笔记末尾添加文字', 'notes.change', 1);
    has('搜索笔记', 'notes.list', 1);
    has('怎么打开笔记', 'ui.openNote', 1);
    has('给笔记设置提醒', 'notes.update');
    has('怎么添加按钮', 'parts.button', 1);
    has('按钮点击事件', 'when.pressed', 1);
    has('上传图片', 'uploads');
    has('夜间模式', 'theme');
    has('定时器', 'when.done', 1);
    has('每隔几秒运行', 'when.every', 1);
    has('每天重置', 'when.newDay', 1);
    has('跳转到另一个界面', 'go', 1);
    has('确认删除', 'confirm', 1);
    has('复制到剪贴板', 'copyText', 1);
    has('随机数', 'random', 1);
    has('四舍五入', 'round', 1);
    has('怎么给列表排序', 'sorted', 1);
    has('两个日期相差几天', 'daysBetween', 1);
    has('改变组件的颜色', 'part.set', 1);
    has('多语言', 'tip-languages');
    has('播放声音', 'sandbox', 1);
    has('请求太频繁', 'error:rate_limited', 1);
    has('笔记太长', 'limits-notes');
    has('为什么会失败', 'error-codes', 1);
    has('侧边面板', 'places.panel', 1);
    has('为什么需要权限', 'permission-how', 1);
  });
  it('cuts a question by the words it knows, however it is put', () => {
    for (const query of ['隐藏组件', '怎么隐藏组件', '我想把一个组件隐藏起来', '组件要怎么隐藏呢']) expect(ids(query, 1), query).toEqual(['part.hide']);
    expect(index.find('图片要怎么上传').terms.slice(1)).toEqual(['图片', '上传']);
    expect(ids('图片要怎么上传').sort()).toEqual(ids('上传图片').sort());
  });
  it('leaves out what says nothing, and finds nothing for nonsense', () => {
    expect(ids('toast 怎么用', 2).sort()).toEqual(['toast', 'ui.toast']);
    expect(ids('为什么不能用 localStorage', 1)).toEqual(['sandbox']);
    expect(ids('麒麟凤凰')).toEqual([]);
  });
  it('still finds by name and in English', () => {
    expect(ids('notes.create', 1)).toEqual(['notes.create']);
    expect(ids('dark mode')).toContain('theme');
  });
  it('marks the words that were asked for', () => {
    const marked = (text, query) => marks(text, index.find(query).terms).map(([from, to]) => text.slice(from, to));
    expect(marked('新建一条笔记，并返回这条笔记。', '怎么新建笔记')).toEqual(['新建', '笔记', '笔记']);
  });
  it('is quick', () => {
    const queries = ['笔', '笔记', '怎么保存数据', '在笔记末尾添加文字', '麒麟凤凰', '按钮的颜色可以改吗'];
    const before = performance.now();
    for (let i = 0; i < 5; i++) queries.forEach((query) => index.find(query));
    expect((performance.now() - before) / (5 * queries.length)).toBeLessThan(40);
  });
  it('has words only for what the entries are found by, or named', () => {
    const all = new Set(ENTRIES.flatMap(({ id, code = '', find = '' }) => [...find.toLowerCase().split(/\s+/), ...`${id} ${code}`.replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z\d]+/)]));
    expect(Object.keys(spokenHans.FIND).filter((word) => !all.has(word))).toEqual([]);
  });
});

describe('colours', () => {
  const kinds = (code, kind) => piecesOf(code, kind).filter((piece) => piece.kind).map(({ text, kind: of }) => `${of} ${text}`);
  it('tell words, calls, texts, numbers and comments apart', () => {
    expect(kinds("const a = await notes.get('x'); // 1 more")).toEqual(['word const', 'word await', 'call get', "text 'x'", 'note // 1 more']);
    expect(kinds('data.if = week1 + 2.5')).toEqual(['number 2.5']);
    expect(kinds('{ default: 1, new: x }')).toEqual(['number 1']);
  });
  it('look into templates', () => {
    expect(kinds('`a ${num(b)} c`')).toEqual(['text `a ${', 'call num', 'text } c`']);
    expect(kinds('`${list.map((x) => `<${x}>`)}`;')).toEqual(['text `${', 'call map', 'text `<${', 'text }>`', 'text }`']);
    expect(piecesOf('`open ${').map(({ text }) => text).join('')).toBe('`open ${');
  });
  it('know JSON and other files', () => {
    expect(kinds('{ "a": "b", "n": 2 }', 'json')).toEqual(['key "a"', 'text "b"', 'key "n"', 'number 2']);
    expect(kinds('node x.mjs # runs it', 'text')).toEqual(['note # runs it']);
  });
});

describe('an example in a module', () => {
  it('knows what it takes from the kit', () => {
    expect(usesOf(entryOf('when.pressed').example)).toContain('when');
    expect(usesOf('when.noteChange((note) => toast(note.title));')).toEqual(['toast', 'when']);
    expect(usesOf("const { notes: found } = await notes.list({ label: 'x' }); // toast")).toEqual(['notes']);
    expect(usesOf('`${num(1)} toast`; a ? first : last')).toEqual(['first', 'last', 'num']);
    expect(wholeOf('toast(1);')).toBe("import { toast } from './kit.js';\n\ntoast(1);");
    expect(wholeOf('let a = 1;')).toBe('let a = 1;');
  });
  it('goes to the end of the code, with one import line', () => {
    expect(withExample('', 'toast(1);')).toEqual({ text: "import { toast } from './kit.js';\n\ntoast(1);\n", line: 3 });
    const { text, line } = withExample("import { data, when } from './kit.js';\n\nwhen.opens(() => {});\n\n", 'when.every(5, () => toast(1));');
    expect(text).toBe("import { data, toast, when } from './kit.js';\n\nwhen.opens(() => {});\n\nwhen.every(5, () => toast(1));\n");
    expect(line).toBe(5);
    expect(text.split('\n')[line - 1]).toMatch(/^when\.every/);
  });
  it('goes only where there is code', () => {
    const project = newProject();
    const screen = Object.values(project.places)[0].screens[0];
    const view = { tab: 'layout', screen };
    expect(targetOf(project, view)).toEqual({ name: screen, text: '' });
    expect(targetOf({ ...project, logic: { [screen]: { use: 'blocks', blocks: {}, text: '' } } }, view)).toBe(null);
    expect(targetOf({ ...project, files: { 'a.js': '1;' } }, { tab: 'logic', screen, logic: 'a.js' })).toEqual({ name: 'a.js', text: '1;' });
    expect(targetOf({ ...project, files: { 'a.css': '' } }, { tab: 'logic', screen, logic: 'a.css' })).toBe(null);
    const put = putExample(project, targetOf(project, view), 'toast(1);');
    expect(put.project.logic[screen].use).toBe('code');
    expect(put.project.logic[screen].text).toContain('toast(1);');
    expect(addImport(put.project.logic[screen].text, 'toast')).toBe(null);
  });
});

describe('what an entry looks like', () => {
  it('has a short name', () => {
    expect(['notes.create', 'part.show', 'part', 'how-it-works', 'when', 'when.pressed', 'onKeys', 'part.value', 'error:no_click', 'parts.button', 'changesTo'].map((id) => nameOf(entryOf(id)))).toEqual([
      'notes.create', 'part().show', 'part', 'Module overview', 'when', 'when.pressed', 'onKeys', 'part().value', 'no_click', 'Button', 'changesTo',
    ]);
    expect(ENTRIES.filter((entry) => /[\n({]/.test(nameOf(entry).replace('()', ''))).map(({ id }) => id)).toEqual([]);
  });
  it('begins with one sentence', () => {
    expect(briefOf('Makes a note. Gives it back.')).toBe('Makes a note.');
    expect(briefOf('ノートを作ります。返します。')).toBe('ノートを作ります。');
    expect(briefOf('A day such as `2026-12-30`, or 2.5 of them.')).toBe('A day such as `2026-12-30`, or 2.5 of them.');
    expect(briefOf('A unit, e.g. km. Optional.')).toBe('A unit, e.g. km.');
    expect(ENTRIES.filter(({ text }) => briefOf(text).length > 190).map(({ id }) => id)).toEqual([]);
  });
  it('has links and code in its texts', () => {
    expect(inlineOf('See [the limits](limits-calls), `notes.get()` or `title`.')).toEqual([{ text: 'See ' }, { text: 'the limits', to: 'limits-calls' }, { text: ', ' }, { text: 'notes.get()', code: true, to: 'notes.get' }, { text: ' or ' }, { text: 'title', code: true }, { text: '.' }]);
    expect(inlineOf('[`gone`](error:gone)')).toEqual([{ text: 'gone', code: true, to: 'error:gone' }]);
    expect(inlineOf('`data[0]` and `{…}`')).toEqual([{ text: 'data[0]', code: true }, { text: ' and ' }, { text: '{…}', code: true }]);
  });
});
