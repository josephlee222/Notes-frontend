// A planner: tasks as cards on a board, and the days they are for in a month. What it shows: tabs, a board whose cards are dragged, a calendar that picks a day, and blocks that ask
// which tab is open.
import { newProject } from '../model/project.js';
import { add, data, does, is, named, not, number, on, oneOf, part, text, today, when, words } from './make.js';
import { icon, inWords, note } from './written.js';

const WORDS = inWords(
  ['Week planner', '週間プランナー', '周计划', '週計畫'],
  ['Your tasks on a board, and the days they are for', 'タスクをボードで進めて、いつやるかをカレンダーで確認', '在看板上推进任务，在月历上查看日期', '在看板上推進任務，在月曆上查看日期'],
  ['What needs doing?', 'やることは?', '要做什么？', '要做什麼？'],
  ['Add this task', 'このタスクを追加', '添加这项任务', '新增這項任務'],
  ['Board', 'ボード', '看板', '看板'],
  ['Month', 'カレンダー', '月历', '月曆'],
  ['To do', '未着手', '待办', '待辦'],
  ['Doing', '進行中', '进行中', '進行中'],
  ['Done', '完了', '已完成', '已完成'],
  ['Drop a card here', 'ここにカードをドロップ', '把卡片拖到这里', '把卡片拖到這裡'],
  ['Nothing is planned for this day.', 'この日の予定はありません。', '这一天没有安排。', '這一天沒有安排。'],
  ['Take away what is done', '完了したタスクを削除', '清除已完成的任务', '清除已完成的任務'],
  ['Nothing is done yet.', '完了したタスクはまだありません。', '还没有已完成的任务。', '還沒有已完成的任務。'],
  ['Take away everything that is done?', '完了したタスクをすべて削除しますか?', '要清除所有已完成的任务吗？', '要清除所有已完成的任務嗎？'],
  ['Take away', '削除する', '清除', '清除'],
  ['All done. Well done!', '全部終わりました。お見事!', '全部完成了，真棒！', '全部完成了，做得好！'],
  ['Task', 'タスク', '任务', '任務'],
  ['Delete', '削除', '删除', '刪除'],
  ['What is it?', '内容', '内容', '內容'],
  ['How far is it?', '進み具合', '进度', '進度'],
  ['For which day?', 'いつやりますか?', '安排在哪一天？', '安排在哪一天？'],
  ['Notes', 'メモ', '备注', '備註'],
  ['Deleted', '削除しました', '已删除', '已刪除'],
);
const COMMENTS = inWords(
  ['While the month is open, a new task is for the day that is picked there.', 'カレンダーのタブを開いているときは、選んだ日のタスクとして追加します。', '打开月历时，新任务会安排在选中的那一天。', '開啟月曆時，新任務會安排在選取的那一天。'],
  ['The name of a column, as it is written in the board: this is what a card keeps.', 'ボードに書いてある列の名前です。カードにはこの名前が保存されます。', '这是看板上写的列名，卡片里保存的就是它。', '這是看板上寫的欄名，卡片中儲存的就是它。'],
);

const COLUMNS = ['To do', 'Doing', 'Done'];
const DONE = on('where', { LIST: data('tasks'), FIELD: 'state', VALUE: text('Done') });
const count = (LIST) => on('count', { LIST });
const title = on('change_case', { HOW: 'trim', TEXT: data('newTask') });
const isEmpty = (VALUE) => on('is_empty', { VALUE });

const main = {
  title: '',
  bar: [{ name: 'clear', icon: icon('CleaningServices'), label: 'Take away what is done' }],
  parts: [
    part('row', 'newRow', { wrap: false }, [
      part('textField', 'newTask', { hint: 'What needs doing?', data: 'newTask' }),
      part('iconButton', 'add', { icon: icon('Add'), label: 'Add this task', look: 'filled' }),
    ]),
    part('tabs', 'tabs', {}, [
      part('tab', 'boardTab', { text: 'Board' }, [
        part('board', 'board', { items: 'tasks', field: 'state', columns: COLUMNS, opens: 'task', empty: 'Drop a card here' }, [
          part('text', 'cardTitle', { text: '{title}', look: 'strong' }),
          part('text', 'cardDay', { text: '{dayText(day)}', look: 'small', showWhen: 'day' }),
        ]),
      ]),
      part('tab', 'monthTab', { text: 'Month' }, [
        part('calendar', 'month', { marks: 'tasks', field: 'day', data: 'picked' }),
        part('heading', 'dayTitle', { text: '{dayText(picked)}', size: 'small' }),
        part('list', 'dayTasks', { items: 'tasks', only: 'day = picked', opens: 'task', empty: 'Nothing is planned for this day.' }, [
          part('row', 'dayRow', { wrap: false }, [part('text', 'dayTask', { text: '{title}', grow: true }), part('text', 'dayState', { text: '{state}', look: 'small' })]),
        ]),
      ]),
    ]),
  ],
};
const mainDoes = does(
  [on('when_opens'), when(isEmpty(data('picked')), [on('set_data', { DATA: 'picked', VALUE: today })])],
  [on('when_pressed', { PART: 'add' }), on('run', { NAME: 'addTask' })],
  [on('when_pressed', { PART: 'newTask' }), on('run', { NAME: 'addTask' })],
  [
    on('function', { NAME: 'addTask' }),
    when(
      not(isEmpty(title)),
      [
        add('tasks', {
          title,
          state: note('The name of a column, as it is written in the board: this is what a card keeps.', text('To do')),
          day: note('While the month is open, a new task is for the day that is picked there.', on('either', { IF: is(on('value_of', { PART: 'tabs' }), '=', text('monthTab')), A: data('picked'), B: text('') })),
        }),
        on('reset', { DATA: 'newTask' }),
      ],
      [on('focus', { PART: 'newTask' })],
    ),
  ],
  [
    on('when_moved', { PART: 'board' }),
    when(on('and_or', { A: is(named('before'), '!=', text('Done')), OP: 'and', B: is(count(DONE), '=', count(data('tasks'))) }), [on('say', { TEXT: words('All done. Well done!') })]),
  ],
  [
    on('when_pressed', { PART: 'clear' }),
    oneOf(
      [is(count(DONE), '=', number(0)), [on('say', { TEXT: words('Nothing is done yet.') })]],
      [on('ask_yes', { TITLE: words('Take away everything that is done?'), OK: words('Take away'), LOOK: 'danger' }), [on('remove_where', { DATA: 'tasks', FIELD: 'state', VALUE: text('Done') })]],
    ),
  ],
);

const task = {
  title: 'Task',
  bar: [{ name: 'remove', icon: icon('Delete'), label: 'Delete' }],
  parts: [
    part('textField', 'titleField', { label: 'What is it?', data: 'given.title' }),
    part('choice', 'stateField', { label: 'How far is it?', options: COLUMNS, data: 'given.state', look: 'buttons' }),
    part('date', 'dayField', { label: 'For which day?', data: 'given.day' }),
    part('textField', 'notesField', { label: 'Notes', data: 'given.notes', lines: 4 }),
  ],
};
const taskDoes = does([on('when_pressed', { PART: 'remove' }), on('remove_undo', { THING: on('given'), DATA: 'tasks', TEXT: words('Deleted') }), on('back')]);

export default function week() {
  const field = (kind) => ({ kind });
  const project = newProject({
    name: 'Week planner',
    summary: 'Your tasks on a board, and the days they are for',
    color: '#b3386b',
    icon: icon('ViewKanban'),
    words: WORDS,
    data: {
      tasks: { kind: 'records', start: [], fields: { title: field('text'), state: field('text'), day: field('date'), notes: field('text') } },
      picked: { kind: 'date', start: '', keep: 'open' },
      newTask: { kind: 'text', start: '', keep: 'open' },
    },
    places: { page: { screens: ['main', 'task'] } },
    screens: { main, task },
    logic: { main: mainDoes, task: taskDoes },
  });
  return { project, comments: COMMENTS };
}
