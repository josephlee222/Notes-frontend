// Small modules for the made-up gallery of the preview (../gallery.samples.js), each with something that the templates don't show: charts, a calendar, a timer, stars, a photo, and code
// that asks another website. What is in them is what somebody left there when they shared it.
import { addDays, today } from 'notes-kit';
import LOCALFLORIST from 'notes-kit/icons/LocalFloristOutlined';
import MOOD from 'notes-kit/icons/MoodOutlined';
import SAVINGS from 'notes-kit/icons/SavingsOutlined';
import TIMER from 'notes-kit/icons/TimerOutlined';
import WATERDROP from 'notes-kit/icons/WaterDropOutlined';
import WBSUNNY from 'notes-kit/icons/WbSunnyOutlined';
import { newProject } from '../model/project.js';
import { add, data, does, item, on, part, text, today as day, when, words } from '../templates/make.js';
import { icon, inWords } from '../templates/written.js';

const ago = (n) => addDays(today(), -n);
const field = (kind) => ({ kind });
const isEmpty = (VALUE) => on('is_empty', { VALUE });
const page = (main, logic, more) => ({ places: { page: { screens: ['main'] } }, screens: { main: { title: '', bar: [], parts: main } }, logic: { main: logic }, ...more });

const POTS = inWords(
  ['Expense pots', 'お金の使い道', '开销罐', '開銷罐'],
  ['Where the money of the month goes', '今月のお金が何に使われたかわかります', '这个月的钱花在了哪里', '這個月的錢花在了哪裡'],
  ['Food', '食費', '餐饮', '餐飲'], ['Home', '住まい', '居家', '居家'], ['Travel', '交通', '交通', '交通'], ['Other', 'その他', '其他', '其他'],
  ['{sum(spent, "amount")} this month', '今月 {sum(spent, "amount")}', '本月 {sum(spent, "amount")}', '本月 {sum(spent, "amount")}'],
  ['How much?', 'いくら?', '多少钱？', '多少錢？'],
  ['Write it down', '記録する', '记下来', '記下來'],
  ['Nothing on this day.', 'この日の記録はありません。', '这一天没有记录。', '這一天沒有記錄。'],
);
export const pots = () => ({
  project: newProject({
    name: 'Expense pots', summary: 'Where the money of the month goes', color: '#c2571a', icon: { name: 'Savings', d: SAVINGS }, words: POTS,
    data: {
      spent: { kind: 'records', start: [['Food', 42, 0], ['Home', 120, 2], ['Travel', 18, 2], ['Food', 31, 5], ['Other', 12, 8]].map(([pot, amount, n]) => ({ pot, amount, day: ago(n) })), fields: { pot: field('text'), amount: field('number'), day: field('date') } },
      pot: { kind: 'text', start: 'Food', keep: 'open' }, amount: { kind: 'number', start: 10, keep: 'open' }, picked: { kind: 'date', start: '', keep: 'open' },
    },
    ...page(
      [
        part('card', 'whole', {}, [part('heading', 'title', { text: '{sum(spent, "amount")} this month', size: 'small' }), part('chart', 'pie', { look: 'pie', values: 'spent', field: 'amount', nameField: 'pot' })]),
        part('choice', 'which', { options: ['Food', 'Home', 'Travel', 'Other'], data: 'pot', look: 'buttons' }),
        part('row', 'line', {}, [part('numberField', 'howMuch', { label: 'How much?', data: 'amount' }), part('button', 'write', { text: 'Write it down', icon: icon('Add') })]),
        part('calendar', 'month', { marks: 'spent', field: 'day', data: 'picked' }),
        part('list', 'thatDay', { items: 'spent', only: 'day = picked', empty: 'Nothing on this day.' }, [part('row', 'one', { align: 'between', wrap: false }, [part('text', 'what', { text: '{pot}' }), part('text', 'many', { text: '{amount}', look: 'strong' })])]),
      ],
      does(
        [on('when_opens'), when(isEmpty(data('picked')), [on('set_data', { DATA: 'picked', VALUE: day })])],
        [on('when_pressed', { PART: 'write' }), add('spent', { pot: data('pot'), amount: data('amount'), day: data('picked') }), on('reset', { DATA: 'amount' })],
      ),
    ),
  }),
});

export const focus = () => ({
  project: newProject({
    name: 'Focus timer', summary: '25 minutes, then a break', color: '#b3386b', icon: { name: 'Timer', d: TIMER },
    data: { done: { kind: 'number', daily: true }, was: { kind: 'text' }, went: { kind: 'number', start: 4 } },
    ...page(
      [
        part('card', 'now', { align: 'center' }, [part('timer', 'clock', { label: 'One thing only', from: '25', data: 'was' }), part('text', 'many', { text: '{done} today', look: 'quiet', align: 'center' })]),
        part('card', 'after', {}, [part('rating', 'stars', { label: 'How did it go?', data: 'went' })]),
      ],
      does([on('when_done', { PART: 'clock' }), on('change_data', { DATA: 'done', BY: on('number', { NUM: 1 }) }), on('say', { TEXT: words('Time for a break') })]),
    ),
  }),
});

export const mood = () => ({
  project: newProject({
    name: 'How was the day?', summary: 'One number each evening, and the line that they make.', color: '#7b4fc9', icon: { name: 'Mood', d: MOOD },
    data: { days: { kind: 'list', start: [5, 6, 4, 7, 7, 3, 6, 8, 7] }, feel: { kind: 'number', start: 5, keep: 'open' } },
    ...page(
      [
        part('card', 'line', {}, [part('heading', 'title', { text: '{round(average(days), 1)} on most days', size: 'small' }), part('chart', 'chart', { look: 'line', values: 'days', most: 30 })]),
        part('card', 'tonight', {}, [part('slider', 'number', { label: 'And today?', data: 'feel', min: '1', max: '10' }), part('button', 'keep', { text: 'Keep it' })]),
      ],
      does([on('when_pressed', { PART: 'keep' }), on('add_value', { VALUE: data('feel'), DATA: 'days' }), on('say', { TEXT: words('Good night') })]),
    ),
  }),
});

export const plants = () => ({
  project: newProject({
    name: 'Plant diary', summary: 'Who needs water, with photos', color: '#1b7f4b', icon: { name: 'LocalFlorist', d: LOCALFLORIST },
    data: { plants: { kind: 'records', start: [{ name: 'Monstera', photo: '', day: ago(6) }, { name: 'Basil', photo: '', day: ago(1) }], fields: { name: field('text'), photo: field('text'), day: field('date') } }, name: { kind: 'text', keep: 'open' } },
    places: { page: { screens: ['main', 'plant'] } },
    screens: {
      main: {
        title: '', bar: [],
        parts: [
          part('list', 'all', { items: 'plants', opens: 'plant', empty: 'No plants yet.' }, [part('row', 'one', { wrap: false }, [part('column', 'said', { grow: true }, [part('text', 'called', { text: '{name}', look: 'strong' }), part('text', 'last', { text: 'Water: {dayText(day)}', look: 'small' })]), part('iconButton', 'water', { icon: { name: 'WaterDrop', d: WATERDROP }, label: 'It got water', look: 'tonal' })])]),
          part('row', 'below', { wrap: false }, [part('textField', 'newName', { hint: 'A new plant', data: 'name' }), part('iconButton', 'add', { icon: icon('Add'), label: 'Add', look: 'filled' })]),
        ],
      },
      plant: { title: 'Plant', bar: [], parts: [part('textField', 'nameField', { label: 'Name', data: 'given.name' }), part('photo', 'photoField', { label: 'Photo', data: 'given.photo' })] },
    },
    logic: {
      main: does(
        [on('when_pressed', { PART: 'water' }), on('set_field', { THING: item, FIELD: 'day', VALUE: day })],
        [on('when_pressed', { PART: 'add' }), when(on('not', { A: isEmpty(data('name')) }), [add('plants', { name: data('name'), photo: text(''), day }), on('reset', { DATA: 'name' })])],
      ),
    },
  }),
});

const ASKS = `import { data, when } from './kit.js';

// No key is needed for this one.
const WHERE = 'https://api.open-meteo.com/v1/forecast?latitude=51.5&longitude=-0.1&current=temperature_2m';

async function look() {
  try {
    const answer = await fetch(WHERE);
    data.degrees = Math.round((await answer.json()).current.temperature_2m) + '°';
  } catch {
    data.degrees = '–';
  }
}
when.opens(look);
when.pressed('again', look);
`;
export const weather = () => ({
  project: newProject({
    name: 'Out of the window', summary: 'How warm it is in London.', color: '#00838f', icon: { name: 'WbSunny', d: WBSUNNY }, network: ['https://api.open-meteo.com'],
    data: { degrees: { kind: 'text', start: '…', keep: 'open' } },
    ...page([part('card', 'now', {}, [part('text', 'number', { text: '{degrees}', look: 'huge', align: 'center' }), part('button', 'again', { text: 'Look again', look: 'text', align: 'center' })])], { use: 'code', blocks: null, text: ASKS }),
  }),
});
