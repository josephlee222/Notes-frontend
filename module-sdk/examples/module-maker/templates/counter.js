// A number that goes up and down, the days before as bars, and the same once more in a note, with a number of its own. What it shows: data that starts again each day, what
// happens on a new day, Undo, and what is kept in a note.
import { addData, newProject } from '../model/project.js';
import { data, does, is, named, number, on, part, when, words } from './make.js';
import { icon, inWords, note } from './written.js';

const WORDS = inWords(
  ['Counter', 'カウンター', '计数器', '計數器'],
  ['Counts anything, and shows the last seven days', '何でも数えて、7日間の記録も見られます', '什么都能数，还能看到最近 7 天的记录', '什麼都能數，還可以查看最近 7 天的記錄'],
  ['Today', '今日', '今天', '今天'],
  ['One less', '1つ減らす', '减一', '減一'],
  ['Add one', '1つ増やす', '加一', '加一'],
  ['Start again', '最初から', '重新开始', '重新開始'],
  ['Last 7 days', '過去7日間', '最近 7 天', '最近 7 天'],
  ['{sum(week) + count} in all', '合計 {sum(week) + count}', '共 {sum(week) + count}', '共 {sum(week) + count}'],
  ['Back to 0', '0に戻しました', '已归零', '已歸零'],
  ['What do you count?', '何を数えますか?', '要数什么？', '要數什麼？'],
);
const COMMENTS = inWords(
  ['The day is over: its number becomes a bar.', '1日が終わったので、その数をグラフに加えます。', '一天结束了：把当天的数字变成一根柱子。', '一天結束了：將當天的數字變成一條長條。'],
  ['Days on which nobody opened this get a bar, too.', '開かなかった日の分も加えます。', '没有打开过的日子也要有一根柱子。', '沒有開啟過的日子也要有一條長條。'],
);

// The same three buttons on the page and in the note, each with a number of its own.
const buttons = (more, less, again, count) => [
  [on('when_pressed', { PART: more }), on('change_data', { DATA: count, BY: number(1) })],
  [on('when_pressed', { PART: less }), when(is(data(count), '>', number(0)), [on('change_data', { DATA: count, BY: number(-1) })])],
  [
    on('when_pressed', { PART: again }),
    on('remember', { VAR: 'before', VALUE: data(count) }),
    on('reset', { DATA: count }),
    on('say_undo', { TEXT: words('Back to 0'), DO: [on('set_data', { DATA: count, VALUE: named('before') })] }),
  ],
];

export default function counter() {
  let project = newProject({
    name: 'Counter',
    summary: 'Counts anything, and shows the last seven days',
    color: '#1a73e8',
    icon: icon('PlusOne'),
    words: WORDS,
    places: { page: { screens: ['main'] }, block: { title: 'Counter', screens: ['inNote'] } },
    screens: {
      main: {
        title: '', bar: [],
        parts: [
          part('card', 'today', {}, [
            part('text', 'day', { text: 'Today', look: 'quiet', align: 'center' }),
            part('text', 'number', { text: '{count}', look: 'huge', align: 'center' }),
            part('row', 'buttons', { align: 'center' }, [
              part('iconButton', 'less', { icon: icon('Remove'), label: 'One less', look: 'tonal' }),
              part('button', 'add', { text: 'Add one', icon: icon('Add') }),
              part('iconButton', 'again', { icon: icon('RestartAlt'), label: 'Start again', look: 'tonal' }),
            ]),
          ]),
          part('card', 'days', {}, [
            part('row', 'over', { align: 'between' }, [
              part('heading', 'title', { text: 'Last 7 days', size: 'small' }),
              part('text', 'total', { text: '{sum(week) + count} in all', look: 'small' }),
            ]),
            part('chart', 'chart', { values: 'week', labels: 'weekdays', now: 'count' }),
          ]),
        ],
      },
      inNote: {
        title: '', bar: [],
        parts: [
          part('row', 'top', { wrap: false }, [
            part('textField', 'name', { data: 'what', hint: 'What do you count?', grow: true }),
            part('iconButton', 'againHere', { icon: icon('RestartAlt'), label: 'Start again' }),
          ]),
          part('row', 'line', { align: 'center' }, [
            part('iconButton', 'lessHere', { icon: icon('Remove'), label: 'One less', look: 'tonal' }),
            part('text', 'numberHere', { text: '{tally}', look: 'huge', align: 'center' }),
            part('iconButton', 'addHere', { icon: icon('Add'), label: 'Add one', look: 'filled' }),
          ]),
        ],
      },
    },
    logic: {
      main: does(...buttons('add', 'less', 'again', 'count')),
      inNote: does(...buttons('addHere', 'lessHere', 'againHere', 'tally')),
      // (On whichever day it is opened first, on the page or in a note: what is shared runs in both.)
      shared: does([
        on('when_new_day'),
        note('The day is over: its number becomes a bar.', on('add_value', { VALUE: data('count'), DATA: 'week' })),
        note('Days on which nobody opened this get a bar, too.', on('repeat', { N: on('maths', { A: on('days_between', { FROM: named('before'), TO: on('today') }), OP: '-', B: number(1) }), DO: [on('add_value', { VALUE: number(0), DATA: 'week' })] })),
        on('keep_last', { N: number(6), DATA: 'week' }),
      ]),
    },
  });
  for (const [called, field] of Object.entries({
    count: { kind: 'number', daily: true },
    week: { kind: 'list' },
    what: { kind: 'text', keep: 'block' },
    tally: { kind: 'number', keep: 'block' },
  })) project = addData(project, called, field).project;
  return { project, comments: COMMENTS };
}
