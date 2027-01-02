// A reading list: books on the first screen, each with a screen of its own, and the finished ones apart. What it shows: things in a list, a screen for one of them, a
// search, an order that people choose, and blocks of its own that are used in several places.
import { newProject } from '../model/project.js';
import { add, data, does, is, list, named, no, not, number, on, oneOf, part, text, today, when, words, yes } from './make.js';
import { icon, inWords, note } from './written.js';

const WORDS = inWords(
  ['Reading list', '読書リスト', '阅读清单', '閱讀清單'],
  ['Books and reading progress', '本と読書の進み具合', '书籍和阅读进度', '書籍與閱讀進度'],
  ['Search books', '本を検索', '搜索图书', '搜尋書籍'],
  ['Sort', '並べ替え', '排序', '排序'],
  ['New book title', '新しい本のタイトル', '新书的书名', '新書的書名'],
  ['Add book', '本を追加', '添加图书', '新增書籍'],
  ['No books. Add one above.', '本はありません。上の欄から追加できます。', '没有图书，可在上方添加。', '沒有書籍，可在上方新增。'],
  ['{read} of {pages} pages', '{pages}ページ中{read}ページ', '已读 {read} 页，共 {pages} 页', '已讀 {read} 頁，共 {pages} 頁'],
  ['Finished', '読み終えた本', '已读完', '已讀完'],
  ["Books finished: {count(books, 'done')} · Pages read: {sum(books, 'read')}", "読み終えた本：{count(books, 'done')} · 読んだページ：{sum(books, 'read')}", "读完的书：{count(books, 'done')} · 读过的页数：{sum(books, 'read')}", "讀完的書：{count(books, 'done')} · 讀過的頁數：{sum(books, 'read')}"],
  ['Book', '本', '图书', '書籍'],
  ['Delete', '削除', '删除', '刪除'],
  ['Enter page numbers to show progress.', 'ページ数を入力すると、進行状況が表示されます。', '输入页数后显示进度。', '輸入頁數後顯示進度。'],
  ['Add 10 pages', '10ページ追加', '加 10 页', '加 10 頁'],
  ['Mark as finished', '読了にする', '标为已读完', '標示為已讀完'],
  ['Read again', 'もう一度読む', '再读一遍', '再讀一遍'],
  ['Rating', '評価', '评分', '評分'],
  ['Title', 'タイトル', '书名', '書名'],
  ['Author', '著者', '作者', '作者'],
  ['Pages read', '読んだページ', '已读页数', '已讀頁數'],
  ['Total pages', '総ページ数', '总页数', '總頁數'],
  ['Date finished', '読了日', '读完日期', '讀完日期'],
  ['Review', '感想', '读后感', '讀後心得'],
  ['Add review', '感想を追加', '添加读后感', '新增讀後心得'],
  ['Sort by', '並べ替え', '排序方式', '排序方式'],
  ['Date added', '追加日', '添加日期', '新增日期'],
  ['{n} books finished', '{n}冊読み終えました', '已读完 {n} 本书', '已讀完 {n} 本書'],
  ['Deleted', '削除しました', '已删除', '已刪除'],
);
const COMMENTS = inWords(
  ['The button and Enter in the field do the same, so it is a block of its own.', 'ボタンを押しても、欄でEnterを押しても同じなので、自分のブロックにまとめています。', '点击按钮和在输入框里按 Enter 做的事一样，所以做成了自己的积木。', '按下按鈕和在欄位中按 Enter 的動作相同，所以做成自訂積木。'],
  ['Goes to the list on the first screen: it puts the books in the order of this field.', '最初の画面のリストで使います。本をこの項目の順に並べます。', '给第一个界面的列表用：图书按这个字段排列。', '用於第一個畫面的清單：書籍會依這個欄位排序。'],
  ['The screen was opened with a book from the list. This is it, by a short name.', 'この画面は、リストの本を渡されて開きました。その本を短い名前で呼びます。', '这个界面打开时拿到了列表里的一本书，这里给它起个简短的名字。', '這個畫面是由清單中的一本書開啟的，這裡為那本書取一個簡短的名稱。'],
  ['On the last page it is finished.', '最後のページまで来たら読了です。', '读到最后一页就是读完了。', '讀到最後一頁就算讀完。'],
);

const given = on('given');
const keep = on('remember', { VALUE: given, VAR: 'book' });
const of = (FIELD) => on('field', { FIELD, THING: named('book') });
const set = (FIELD, VALUE) => on('set_field', { FIELD, THING: named('book'), VALUE });
const run = (NAME) => on('run', { NAME }, { extraState: { inputs: [] } });
const to = (NAME) => on('function', { NAME }, { extraState: { inputs: 0 } });

const main = {
  title: '',
  search: 'search',
  searchHint: 'Search books',
  bar: [{ name: 'sort', icon: icon('Sort'), label: 'Sort' }],
  parts: [
    part('row', 'newRow', { wrap: false }, [
      part('textField', 'newBook', { hint: 'New book title', data: 'newTitle' }),
      part('iconButton', 'add', { icon: icon('Add'), label: 'Add book', look: 'filled' }),
    ]),
    part('list', 'reading', { items: 'sorted(books, order)', only: "not done and contains(title + ' ' + author, search)", look: 'cards', opens: 'book', empty: 'No books. Add one above.' }, [
      part('text', 'bookTitle', { text: '{title}', look: 'strong' }),
      part('text', 'bookAuthor', { text: '{author}', look: 'quiet', showWhen: 'author' }),
      part('progress', 'bookProgress', { value: 'read', most: 'pages', label: '{read} of {pages} pages', showWhen: 'pages' }),
    ]),
    part('heading', 'finishedTitle', { text: 'Finished', size: 'small', showWhen: "count(books, 'done')" }),
    part('list', 'finishedBooks', { items: 'books', only: "done and contains(title + ' ' + author, search)", sortBy: 'finished', down: true, look: 'lines', opens: 'book', empty: '' }, [
      part('row', 'finishedRow', { wrap: false }, [part('text', 'finishedBook', { text: '{title}', grow: true }), part('text', 'finishedStars', { text: '{stars}' })]),
      part('text', 'finishedDay', { text: '{dayText(finished)}', look: 'small' }),
    ]),
    part('text', 'totals', { text: "Books finished: {count(books, 'done')} · Pages read: {sum(books, 'read')}", look: 'small', align: 'center', showWhen: "sum(books, 'read') or count(books, 'done')" }),
  ],
};
const title = on('change_case', { HOW: 'trim', TEXT: data('newTitle') });
const order = (choice, field) => [is(named('choice'), '=', words(choice)), [on('set_data', { DATA: 'order', VALUE: text(field) })]];
const mainDoes = does(
  [on('when_pressed', { PART: 'add' }), run('addBook')],
  [on('when_pressed', { PART: 'newBook' }), run('addBook')],
  [
    note('The button and Enter in the field do the same, so it is a block of its own.', to('addBook')),
    when(not(on('is_empty', { VALUE: title })), [add('books', { title }), on('reset', { DATA: 'newTitle' })], [on('focus', { PART: 'newBook' })]),
  ],
  [
    on('when_pressed', { PART: 'sort' }),
    on('choose', {
      TITLE: words('Sort by'),
      LIST: list(words('Date added'), words('Title'), words('Author')),
      VAR: 'choice',
      DO: [note('Goes to the list on the first screen: it puts the books in the order of this field.', oneOf(order('Date added', ''), order('Title', 'title'), order('Author', 'author')))],
    }),
  ],
);

const book = {
  title: 'Book',
  bar: [{ name: 'remove', icon: icon('Delete'), label: 'Delete' }],
  parts: [
    part('card', 'progressCard', {}, [
      part('progress', 'ring', { value: 'given.read', most: 'given.pages', look: 'ring', label: '{percent(given.read / given.pages)}', showWhen: 'given.pages' }),
      part('text', 'noPages', { text: 'Enter page numbers to show progress.', look: 'quiet', align: 'center', showWhen: 'not given.pages and not given.done' }),
      part('row', 'buttons', { align: 'center' }, [
        part('button', 'more', { text: 'Add 10 pages', look: 'tonal', showWhen: 'not given.done and given.read < given.pages' }),
        part('button', 'finish', { text: 'Mark as finished', icon: icon('Check'), showWhen: 'not given.done' }),
        part('button', 'again', { text: 'Read again', icon: icon('Replay'), look: 'outlined', showWhen: 'given.done' }),
      ]),
    ]),
    part('choice', 'starsField', { label: 'Rating', options: ['★', '★★', '★★★'], data: 'given.stars', look: 'buttons', showWhen: 'given.done' }),
    part('textField', 'titleField', { label: 'Title', data: 'given.title' }),
    part('textField', 'authorField', { label: 'Author', data: 'given.author' }),
    part('row', 'pagesRow', {}, [
      part('numberField', 'readField', { label: 'Pages read', data: 'given.read', min: '0', max: 'given.pages ? given.pages : 99999' }),
      part('numberField', 'pagesField', { label: 'Total pages', data: 'given.pages', min: 'given.read' }),
    ]),
    part('date', 'finishedField', { label: 'Date finished', data: 'given.finished', showWhen: 'given.done' }),
    part('textField', 'thoughtsField', { label: 'Review', hint: 'Add review', data: 'given.thoughts', lines: 4 }),
  ],
};
const finished = on('count', { LIST: on('where', { LIST: data('books'), FIELD: 'done', VALUE: yes }) });
const bookDoes = does(
  [
    on('when_pressed', { PART: 'more' }),
    note('The screen was opened with a book from the list. This is it, by a short name.', keep),
    set('read', on('min_max', { HOW: 'min', A: on('maths', { A: of('read'), OP: '+', B: number(10) }), B: of('pages') })),
    note('On the last page it is finished.', when(is(of('read'), '=', of('pages')), [run('finishBook')])),
  ],
  [on('when_pressed', { PART: 'finish' }), run('finishBook')],
  [
    to('finishBook'),
    keep,
    set('done', yes),
    set('finished', today),
    when(is(of('pages'), '>', number(0)), [set('read', of('pages'))]),
    on('say', { TEXT: on('several', { N: finished, ONE: 'Well done! Your first book.', TEXT: '{n} books finished' }) }),
  ],
  [on('when_pressed', { PART: 'again' }), keep, set('done', no), set('read', number(0))],
  [on('when_pressed', { PART: 'remove' }), on('remove_undo', { THING: given, DATA: 'books', TEXT: words('Deleted') }), on('back')],
);

export default function reading() {
  const field = (kind) => ({ kind });
  const project = newProject({
    name: 'Reading list',
    summary: 'Books and reading progress',
    color: '#9a5b00',
    icon: icon('MenuBook'),
    words: WORDS,
    data: {
      books: { kind: 'records', start: [], fields: { title: field('text'), author: field('text'), pages: field('number'), read: field('number'), done: field('yesno'), finished: field('date'), stars: field('text'), thoughts: field('text') } },
      order: { kind: 'text', start: '' },
      newTitle: { kind: 'text', start: '', keep: 'open' },
      search: { kind: 'text', start: '', keep: 'open' },
    },
    places: { page: { screens: ['main', 'book'] } },
    screens: { main, book },
    logic: { main: mainDoes, book: bookDoes },
  });
  return { project, comments: COMMENTS };
}
