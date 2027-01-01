// It picks one of some choices, and rolls dice. What it shows: a list that people fill themselves, blocks that run again and again and wait in between, a second screen, and
// pictures with data in their name.
import { newProject } from '../model/project.js';
import { data, does, is, item, list, number, on, part, text, when, words } from './make.js';
import { icon, inWords, note } from './written.js';

const WORDS = inWords(
  ['Random picker', 'くじ引き', '随机抽选', '隨機抽選'],
  ['Picks one of your choices, and rolls dice', '候補からひとつを選びます。サイコロも振れます', '从你的选项里抽一个，还能掷骰子', '從你的選項裡抽一個，還能擲骰子'],
  ['Dice', 'サイコロ', '骰子', '骰子'],
  ['What will it be?', '何になるかな？', '会是哪一个呢？', '會是哪一個呢？'],
  ['Let me see…', 'どれにしようかな…', '让我想想…', '讓我想想…'],
  ['This one!', 'これに決まり！', '就是它了！', '就是它了！'],
  ['Pick one', 'ひとつ選ぶ', '抽一个', '抽一個'],
  ['Choices', '候補', '选项', '選項'],
  ['One more choice', '候補を追加', '再加一个选项', '再加一個選項'],
  ['Add this choice', 'この候補を追加', '添加这个选项', '新增這個選項'],
  ['Delete', '削除', '删除', '刪除'],
  ['Deleted', '削除しました', '已删除', '已刪除'],
  ['Nothing to pick from yet', '候補がまだありません', '还没有选项', '還沒有選項'],
  ['Add at least two choices first.', '先に候補を2つ以上追加してください。', '请先添加至少两个选项。', '請先新增至少兩個選項。'],
  ['{sum(dice)} in all', '合計 {sum(dice)}', '共 {sum(dice)} 点', '共 {sum(dice)} 點'],
  ['Roll', '振る', '掷骰子', '擲骰子'],
  ['How many dice', 'サイコロの数', '骰子数量', '骰子數量'],
);
const COMMENTS = inWords(
  ['It goes through some of them, slower and slower. The last one stays.', 'いくつかの候補を、だんだんゆっくり表示します。最後のひとつが残ります。', '依次显示几个选项，越来越慢，最后停下的就是结果。', '依序顯示幾個選項，越來越慢，最後停下的就是結果。'],
  ['Each turn throws all of them anew.', '毎回、すべてのサイコロを振り直します。', '每一轮都把所有骰子重新掷一次。', '每一輪都把所有骰子重新擲一次。'],
);
/** What there is to pick from at first, for the person to change: that isn't translated by itself, as it is data. */
const CHOICES = { en: ['Pizza', 'Noodles', 'Curry', 'Salad'], ja: ['カレー', 'ラーメン', 'パスタ', 'お寿司'], 'zh-Hans': ['火锅', '面条', '饺子', '沙拉'], 'zh-Hant': ['火鍋', '牛肉麵', '水餃', '沙拉'] };

/** The six faces of a die, as pictures: pictures/dice-1.svg … */
const DOTS = { 1: 'e', 2: 'ai', 3: 'aei', 4: 'acgi', 5: 'acegi', 6: 'adgcfi' };
const face = (n) => {
  const dots = [...DOTS[n]].map((dot) => 'abcdefghi'.indexOf(dot)).map((i) => `<circle cx="${25 + 25 * (i % 3)}" cy="${25 + 25 * Math.floor(i / 3)}" r="8.5"/>`);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" rx="20" fill="#7b4fc9"/><g fill="#fff">${dots.join('')}</g></svg>`)}`;
};
const pictures = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`dice-${n}.svg`, face(n)]));

const run = (NAME) => on('run', { NAME }, { extraState: { inputs: [] } });
const to = (NAME) => on('function', { NAME }, { extraState: { inputs: 0 } });
const caption = (says) => on('set_prop', { PROP: 'text', PART: 'caption', VALUE: words(says) });
const wait = (by) => on('wait', { N: on('maths', { A: on('name', { USE: 'i' }), OP: '/', B: number(by) }) });

const main = {
  title: '',
  bar: [{ name: 'toDice', icon: icon('Casino'), label: 'Dice', opens: 'dice' }],
  parts: [
    part('card', 'result', { gap: 'small' }, [
      part('text', 'caption', { text: 'What will it be?', look: 'quiet', align: 'center' }),
      part('text', 'picked', { text: '{picked}', look: 'huge', align: 'center' }),
    ]),
    part('button', 'pickOne', { text: 'Pick one', icon: icon('Shuffle'), wide: true }),
    part('heading', 'choicesTitle', { text: 'Choices', size: 'small' }),
    part('list', 'choiceList', { items: 'choices', look: 'lines', empty: 'Nothing to pick from yet' }, [
      part('row', 'choiceRow', { wrap: false }, [part('text', 'choiceName', { text: '{item}', grow: true }), part('iconButton', 'remove', { icon: icon('Delete'), label: 'Delete' })]),
    ]),
    part('row', 'newRow', { wrap: false }, [
      part('textField', 'newField', { hint: 'One more choice', data: 'newChoice' }),
      part('iconButton', 'add', { icon: icon('Add'), label: 'Add this choice', look: 'tonal' }),
    ]),
  ],
};
const newChoice = on('change_case', { HOW: 'trim', TEXT: data('newChoice') });
const mainDoes = does(
  [
    on('when_pressed', { PART: 'pickOne' }),
    when(is(on('count', { LIST: data('choices') }), '<', number(2)), [on('say', { TEXT: words('Add at least two choices first.') }), on('focus', { PART: 'newField' }), on('stop')]),
    caption('Let me see…'),
    note(
      'It goes through some of them, slower and slower. The last one stays.',
      on('count_up', { VAR: 'i', FROM: number(1), TO: number(15), DO: [on('set_data', { DATA: 'picked', VALUE: on('one_of', { WHICH: 'pick', LIST: data('choices') }) }), wait(80)] }),
    ),
    caption('This one!'),
  ],
  [on('when_pressed', { PART: 'add' }), run('addChoice')],
  [on('when_pressed', { PART: 'newField' }), run('addChoice')],
  [
    to('addChoice'),
    when(is(newChoice, '!=', text('')), [on('add_value', { VALUE: newChoice, DATA: 'choices' }), on('reset', { DATA: 'newChoice' })]),
    on('focus', { PART: 'newField' }),
  ],
  [on('when_pressed', { PART: 'remove' }), on('remove_undo', { THING: item, DATA: 'choices', TEXT: words('Deleted') })],
);

const die = (n) => part('picture', `die${'ABCD'[n]}`, { from: `pictures/dice-{dice[${n}]}.svg`, words: `{dice[${n}]}`, height: 'small', fit: 'contain', ...(n && { showWhen: `length(dice) > ${n}` }) });
const dice = {
  title: 'Dice',
  bar: [],
  parts: [
    part('card', 'table', { gap: 'large' }, [part('row', 'diceRow', { align: 'center', gap: 'large' }, [0, 1, 2, 3].map(die)), part('text', 'total', { text: '{sum(dice)} in all', look: 'strong', align: 'center' })]),
    part('button', 'roll', { text: 'Roll', icon: icon('Casino'), wide: true }),
    part('numberField', 'howMany', { label: 'How many dice', data: 'many', min: '1', max: '4' }),
  ],
};
const diceDoes = does(
  [on('when_opens'), run('rollDice')],
  [on('when_pressed', { PART: 'roll' }), run('rollDice')],
  [on('when_edited', { PART: 'howMany' }), run('rollDice')],
  [
    to('rollDice'),
    note(
      'Each turn throws all of them anew.',
      on('count_up', {
        VAR: 'i', FROM: number(1), TO: number(10),
        DO: [on('set_data', { DATA: 'dice', VALUE: list() }), on('repeat', { N: data('many'), DO: [on('add_value', { VALUE: on('chance', { FROM: number(1), TO: number(6) }), DATA: 'dice' })] }), wait(60)],
      }),
    ),
  ],
);

export default function picker(language = 'en') {
  const project = newProject({
    name: 'Random picker',
    summary: 'Picks one of your choices, and rolls dice',
    color: '#7b4fc9',
    icon: icon('Shuffle'),
    words: WORDS,
    pictures,
    data: {
      choices: { kind: 'list', start: CHOICES[language] || CHOICES.en },
      picked: { kind: 'text', start: '?', keep: 'open' },
      newChoice: { kind: 'text', start: '', keep: 'open' },
      dice: { kind: 'list', start: [5, 6], keep: 'open' },
      many: { kind: 'number', start: 2 },
    },
    places: { page: { screens: ['main', 'dice'] } },
    screens: { main, dice },
    logic: { main: mainDoes, dice: diceDoes },
  });
  return { project, comments: COMMENTS };
}
