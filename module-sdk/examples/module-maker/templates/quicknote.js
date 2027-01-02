// A note in a moment: write, save, and go on. What it shows: making notes and opening them, a label that is remembered, the person's notes in a list, and words that are
// still there when saving fails or the page was left.
import { addData, newProject } from '../model/project.js';
import { data, does, named, on, part, when, words } from './make.js';
import { icon, inWords, note } from './written.js';

const WORDS = inWords(
  ['Quick note', 'クイックノート', '快速笔记', '快速筆記'],
  ['Write and save a note', '書いてノートに保存', '写下并保存为笔记', '寫下並儲存為筆記'],
  ['Title', 'タイトル', '标题', '標題'],
  ['Note text', 'ノートの本文', '笔记内容', '筆記內容'],
  ['Label, e.g. Ideas', 'ラベル（例：アイデア）', '标签，例如“灵感”', '標籤，例如「靈感」'],
  ['Save and open', '保存して開く', '保存并打开', '儲存並開啟'],
  ['{if(empty(label), "Latest notes", label)}', '{if(empty(label), "最近のノート", label)}', '{if(empty(label), "最近的笔记", label)}', '{if(empty(label), "最近的筆記", label)}'],
  ['No notes with this label', 'このラベルのノートはありません', '没有带此标签的笔记', '沒有含此標籤的筆記'],
  ['Enter a title or text', 'タイトルか本文を入力してください', '请输入标题或内容', '請輸入標題或內容'],
  ['Saved', '保存しました', '已保存', '已儲存'],
);
const COMMENTS = inWords(
  ['Only once the note is there: when it can\'t be saved, nothing of what was written is lost.', 'ノートができてから消します。保存できなかったときも、書いた内容は残ります。', '笔记存好以后才清空：万一没存上，写的内容也不会丢。', '筆記儲存後才清空：萬一儲存失敗，寫好的內容也不會遺失。'],
);

const trimmed = (name) => on('change_case', { TEXT: data(name), HOW: 'trim' });
const nothingIn = (name) => on('is_empty', { VALUE: trimmed(name) });
const save = (open) => on('run', { NAME: 'saveNote', ARG0: on('yes_no', { YES: open }) }, { extraState: { inputs: ['andOpen'] } });

export default function quicknote() {
  let project = newProject({
    name: 'Quick note',
    summary: 'Write and save a note',
    color: '#c2571a',
    icon: icon('StickyNote2'),
    words: WORDS,
    screens: {
      main: {
        title: '', bar: [],
        parts: [
          part('card', 'paper', {}, [
            part('textField', 'titleField', { data: 'title', hint: 'Title' }),
            part('textField', 'bodyField', { data: 'body', hint: 'Note text', lines: 5 }),
            part('textField', 'labelField', { data: 'label', hint: 'Label, e.g. Ideas' }),
            part('row', 'buttons', { align: 'end', gap: 'small' }, [
              part('button', 'saveAndOpen', { text: 'Save and open', look: 'text' }),
              part('button', 'saveOnly', { text: 'Save', icon: icon('Check') }),
            ]),
          ]),
          part('heading', 'listTitle', { text: '{if(empty(label), "Latest notes", label)}', size: 'small' }),
          part('notes', 'list', { label: '{trim(label)}', most: 5, look: 'lines', empty: 'No notes with this label' }),
        ],
      },
    },
    logic: {
      main: does(
        [on('when_pressed', { PART: 'saveOnly' }), save('false')],
        [on('when_pressed', { PART: 'saveAndOpen' }), save('true')],
        [
          on('function', { NAME: 'saveNote', IN0: 'andOpen' }, { extraState: { inputs: 1 } }),
          when(on('and_or', { A: nothingIn('title'), OP: 'and', B: nothingIn('body') }), [on('say', { TEXT: words('Enter a title or text') }), on('focus', { PART: 'titleField' }), on('stop')]),
          on('note_new', { TITLE: trimmed('title'), THEN: 'keep', TEXT: data('body'), LABEL: trimmed('label') }),
          note("Only once the note is there: when it can't be saved, nothing of what was written is lost.", on('reset', { DATA: 'title' })),
          on('reset', { DATA: 'body' }),
          when(named('andOpen'), [on('note_open', { NOTE: named('made') })], [on('say', { TEXT: words('Saved') })]),
        ],
        [on('when_pressed', { PART: 'titleField' }), on('focus', { PART: 'bodyField' })],
      ),
    },
  });
  for (const name of ['title', 'body', 'label']) project = addData(project, name, { kind: 'text' }).project;
  return { project, comments: COMMENTS };
}
