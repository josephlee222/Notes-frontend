// Habits with a tick for each day, the last seven days of each as dots, and how many days in a row. What it shows: a list of things, functions of one's own that are used in
// two places, a question with a choice, and what happens when a day is over.
import { addData, newProject } from '../model/project.js';
import { add, data, does, is, item, list, named, no, not, number, on, part, text, today, when, words, yes } from './make.js';
import { icon, inWords, note } from './written.js';

const ROW = '{if(done, streak + 1, streak)}';
const WORDS = inWords(
  ['Habit tracker', '習慣トラッカー', '习惯打卡', '習慣追蹤'],
  ['A tick a day for what you want to keep up', '続けたいことに、毎日チェックを付けられます', '想坚持的事，每天打个勾', '想養成的習慣，每天打個勾'],
  ['{count(habits, "done", true)} of {count(habits)} done today', '今日は{count(habits)}個中{count(habits, "done", true)}個できました', '今天完成了 {count(habits, "done", true)}/{count(habits)}', '今天完成了 {count(habits, "done", true)}/{count(habits)}'],
  [`${ROW} days in a row`, `${ROW}日連続`, `连续 ${ROW} 天`, `連續 ${ROW} 天`],
  ['Rename or delete', '名前の変更・削除', '重命名或删除', '重新命名或刪除'],
  ['What do you want to do every day? Write it below.', '毎日続けたいことを、下に書いて追加しましょう。', '想每天做什么？写在下面吧。', '想每天做什麼？請寫在下方。'],
  ['A new habit', '新しい習慣', '新的习惯', '新習慣'],
  ['All done for today. Well done!', '今日の分は全部できました。お見事!', '今天的都完成了，真棒！', '今天的習慣都完成了，做得好！'],
  ['What is this habit called?', 'この習慣の名前は?', '这个习惯叫什么？', '這個習慣要叫什麼？'],
  ['Deleted', '削除しました', '已删除', '已刪除'],
);
const COMMENTS = inWords(
  ['Once for each day that is over, also for those on which nobody opened this.', '終わった日ごとに1回ずつ。開かなかった日の分も数えます。', '每过完一天做一次，没有打开过的日子也算。', '每過一天執行一次，沒有開啟過的日子也算。'],
  ['The oldest of the six dots goes, and the day that is over comes at the end.', '6つの丸のうちいちばん古いものを消し、終わった日を最後に加えます。', '去掉六个圆点里最早的一个，把刚过完的一天加到最后。', '移除六個圓點中最早的一個，再將剛結束的一天加到最後。'],
);

const field = (FIELD, THING = item) => on('field', { FIELD, THING });
const ofHabit = (FIELD) => field(FIELD, named('habit'));
const trimmed = (TEXT) => on('change_case', { TEXT, HOW: 'trim' });
const DONE = on('where', { LIST: data('habits'), FIELD: 'done', VALUE: yes });
const count = (LIST) => on('count', { LIST });

export default function habit() {
  let project = newProject({
    name: 'Habit tracker',
    summary: 'A tick a day for what you want to keep up',
    color: '#1b7f4b',
    icon: icon('TaskAlt'),
    words: WORDS,
    screens: {
      main: {
        title: '', bar: [],
        parts: [
          part('progress', 'today', { value: 'count(habits, "done", true)', most: 'count(habits)', label: '{count(habits, "done", true)} of {count(habits)} done today', showWhen: 'count(habits) > 0' }),
          part('list', 'list', { items: 'habits', look: 'cards', empty: 'What do you want to do every day? Write it below.' }, [
            part('row', 'line', { gap: 'small', wrap: false }, [
              part('checkbox', 'tick', { label: '{title}', data: 'item.done', grow: true }),
              part('iconButton', 'change', { icon: icon('MoreVert'), label: 'Rename or delete' }),
            ]),
            part('row', 'under', { align: 'between', gap: 'small' }, [
              part('text', 'dots', { text: '{week}{if(done, "●", "○")}', look: 'quiet' }),
              part('text', 'inARow', { text: `${ROW} days in a row`, look: 'small', showWhen: 'if(done, streak + 1, streak) > 1' }),
            ]),
          ]),
          part('row', 'below', { wrap: false }, [
            part('textField', 'newHabit', { data: 'draft', hint: 'A new habit', grow: true }),
            part('iconButton', 'addButton', { icon: icon('Add'), label: 'Add', look: 'filled' }),
          ]),
        ],
      },
    },
    logic: {
      main: does(
        [on('when_pressed', { PART: 'addButton' }), on('run', { NAME: 'addHabit' })],
        [on('when_pressed', { PART: 'newHabit' }), on('run', { NAME: 'addHabit' })],
        [
          on('function', { NAME: 'addHabit' }),
          when(not(on('is_empty', { VALUE: trimmed(data('draft')) })), [add('habits', { title: trimmed(data('draft')), week: text('○○○○○○') }), on('reset', { DATA: 'draft' })]),
        ],
        [
          on('when_edited', { PART: 'tick' }),
          when(on('and_or', { A: named('value'), OP: 'and', B: is(count(DONE), '=', count(data('habits'))) }), [on('say', { TEXT: words('All done for today. Well done!') })]),
        ],
        [
          on('when_pressed', { PART: 'change' }),
          on('choose', { TITLE: field('title'), LIST: list(words('Rename'), words('Delete')), VAR: 'choice', DO: [
            when(
              is(named('choice'), '=', words('Rename')),
              [on('ask_text', { TITLE: words('What is this habit called?'), START: field('title'), VAR: 'answer', DO: [on('set_field', { FIELD: 'title', THING: item, VALUE: named('answer') })] })],
              [on('remove_undo', { THING: item, DATA: 'habits', TEXT: words('Deleted') })],
            ),
          ] }),
        ],
        [
          on('when_new_day'),
          note('Once for each day that is over, also for those on which nobody opened this.', on('repeat', { N: on('days_between', { FROM: named('before'), TO: today }), DO: [on('run', { NAME: 'endDay' })] })),
        ],
        [
          on('function', { NAME: 'endDay' }),
          on('for_each', { VAR: 'habit', LIST: data('habits'), DO: [
            when(ofHabit('done'), [on('change_field', { FIELD: 'streak', THING: named('habit'), BY: number(1) })], [on('set_field', { FIELD: 'streak', THING: named('habit'), VALUE: number(0) })]),
            note('The oldest of the six dots goes, and the day that is over comes at the end.', on('set_field', { FIELD: 'week', THING: named('habit'), VALUE: on('join', {
              ITEM0: on('letters', { FROM: number(2), TO: number(6), TEXT: ofHabit('week') }),
              ITEM1: on('either', { IF: ofHabit('done'), A: text('●'), B: text('○') }),
            }, { extraState: { items: 2 } }) })),
            on('set_field', { FIELD: 'done', THING: named('habit'), VALUE: no }),
          ] }),
        ],
      ),
    },
  });
  project = addData(project, 'habits', { kind: 'records', fields: { title: { kind: 'text' }, done: { kind: 'yesno' }, streak: { kind: 'number' }, week: { kind: 'text' } } }).project;
  project = addData(project, 'draft', { kind: 'text', keep: 'open' }).project;
  return { project, comments: COMMENTS };
}
