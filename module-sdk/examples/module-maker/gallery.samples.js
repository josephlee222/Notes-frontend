// What others share in the maker, for its preview alone (node module-sdk/preview.mjs module-sdk/examples/module-maker): some thirty things to find, to look at and to take.
// Nothing of it gets into the package. Each says what it is as the gallery does (`gallery` in module-sdk/notes-sdk.js; who shared it, how many took it and the rest are made up
// where it isn't said), and contentOf() makes the project that it is: a template under another name, one of the small ones of gallery/small.samples.js, or a part taken out of those.
import BOLT from 'notes-kit/icons/BoltOutlined';
import BOOK from 'notes-kit/icons/MenuBookOutlined';
import CART from 'notes-kit/icons/ShoppingCartOutlined';
import CHART from 'notes-kit/icons/InsightsOutlined';
import DICE from 'notes-kit/icons/CasinoOutlined';
import DROP from 'notes-kit/icons/WaterDropOutlined';
import FOOD from 'notes-kit/icons/RestaurantOutlined';
import CALENDAR from 'notes-kit/icons/CalendarMonthOutlined';
import CAMERA from 'notes-kit/icons/PhotoCameraOutlined';
import HEART from 'notes-kit/icons/FavoriteBorderOutlined';
import KANBAN from 'notes-kit/icons/ViewKanbanOutlined';
import LEAF from 'notes-kit/icons/LocalFloristOutlined';
import MOOD from 'notes-kit/icons/MoodOutlined';
import NOTE from 'notes-kit/icons/StickyNote2Outlined';
import PAW from 'notes-kit/icons/PetsOutlined';
import PIE from 'notes-kit/icons/DonutLargeOutlined';
import RUN from 'notes-kit/icons/DirectionsRunOutlined';
import SAVINGS from 'notes-kit/icons/SavingsOutlined';
import STAR from 'notes-kit/icons/StarBorderRounded';
import SUN from 'notes-kit/icons/WbSunnyOutlined';
import TICK from 'notes-kit/icons/TaskAltOutlined';
import TIMER from 'notes-kit/icons/TimerOutlined';
import { focus, mood, plants, pots, weather } from './gallery/small.samples.js';
import { COLORS, idFrom } from './model/names.js';
import { takePart } from './model/own.js';
import counter from './templates/counter.js';
import habit from './templates/habit.js';
import notestats from './templates/notestats.js';
import picker from './templates/picker.js';
import quicknote from './templates/quicknote.js';
import reading from './templates/reading.js';
import { shrink } from './state/packed.js';
import week from './templates/week.js';
import { written } from './templates/written.js';

const [BLUE, GREEN, ORANGE, PURPLE, PINK, TEAL, GREY, BROWN] = COLORS;
const PAGE = ['page'];
const [NAME, SUMMARY] = [60, 200]; // letters in those of a module. In the gallery there is room for more
const LONG = 'For a whole class or a family. Everyone gets a turn, nobody gets two in a row, and whoever was away yesterday comes first today. Change the names at the top, press the big button, and read out what it says. It keeps what came up in the last weeks, so that it stays fair, and it says so when somebody was forgotten. Made for our Friday evenings, where the same person always had to do the dishes, and used in two schools since. Ideas are welcome: write to me.';

const MODULES = [
  { title: 'Expense pots', description: 'Write down what you spend and choose a pot. The chart shows where the money of the month goes, and the calendar on which days.', icon: SAVINGS, color: ORANGE, of: pots, languages: ['en', 'ja', 'zh-Hans', 'zh-Hant'], title_localized: { ja: 'お金の使い道', 'zh-Hans': '开销罐', 'zh-Hant': '開銷罐' }, description_localized: { ja: '使った金額を分類して記録すると、今月のお金の行き先がグラフに、使った日がカレンダーに表示されます。', 'zh-Hans': '记下花了多少并选一个罐子。图表显示这个月的钱去了哪里，月历显示花在哪些天。', 'zh-Hant': '記下花了多少並選一個罐子。圖表顯示這個月的錢去了哪裡，月曆顯示花在哪些天。' }, takes: 64 },
  { title: 'Sprint board', description: 'Cards from left to right, and the days that they are for.', icon: KANBAN, color: PURPLE, of: week, languages: ['en', 'ja'], title_localized: { ja: 'スプリントボード' }, takes: 58 },
  { title: 'Focus timer', description: '25 minutes, then a break.', icon: TIMER, color: PINK, of: focus },
  { title: 'Plant diary', description: 'Who needs water, with photos.', icon: LEAF, color: GREEN, of: plants },
  { title: 'How was the day?', description: 'One number each evening, and the line that they make.', icon: MOOD, color: PURPLE, of: mood },
  { title: 'Out of the window', description: 'How warm it is in London.', icon: SUN, color: TEAL, of: weather, takes: 6 },
  { title: 'Water tracker', description: 'Count your glasses, see how many are left, and how the week went.', icon: DROP, color: BLUE, of: counter, languages: ['en', 'ja'], title_localized: { ja: '水分記録' }, description_localized: { ja: '飲んだ杯数を数えて、残りと1週間の様子を見られます。' }, takes: 42 },
  { title: 'Dinner picker', description: LONG, icon: FOOD, color: ORANGE, of: picker, takes: 17 },
  { title: 'Morning habits', description: 'Ten minutes of everything that is good for you.', icon: TICK, color: GREEN, of: habit },
  { title: 'Books of the year', description: 'What I read, how far I am, and what I thought of it.', icon: BOOK, color: BROWN, of: reading, revision: 4, takes: 31 },
  { title: 'Words in a note', description: 'Beside a note: how many words it has, and how long it takes to read aloud.', icon: CHART, color: TEAL, of: notestats, tags: ['panel'] },
  { title: '家計のひとことメモ', description: '思いついたときにすぐ書いて、あとでまとめて見直せます。', icon: NOTE, color: PINK, of: quicknote, languages: ['ja'], author: '陽子' },
  { title: '喝水打卡', description: '点一下就记一杯，还能看到一周的情况。', icon: DROP, color: TEAL, of: counter, languages: ['zh-Hans'], author: '家豪' },
  { title: 'A counter for everything that one could possibly want to count in a long week', description: '', icon: BOLT, color: PURPLE, of: counter, takes: 0 },
  { title: 'Shopping', description: 'Write it down where you are, and tick it off in the shop.', icon: CART, color: GREEN, of: habit, takes: 1 },
  { title: 'Who is it?', description: 'Draws one of us, for everything that nobody wants to do.', icon: DICE, color: PURPLE, of: picker },
  { title: 'Running', description: 'A tick for each run, and how many weeks in a row.', icon: RUN, color: ORANGE, of: habit, languages: ['en', 'zh-Hans', 'zh-Hant'], title_localized: { 'zh-Hans': '跑步', 'zh-Hant': '跑步' } },
  { title: 'Plants to water', description: 'Every plant, and the days it got something.', icon: LEAF, color: GREEN, of: habit, mine: true, takes: 9, revision: 2 },
  { title: 'Cat diary', description: 'What she ate, what she broke.', icon: PAW, color: BROWN, of: quicknote, takes: 23 },
  { title: 'Push-ups', description: 'One more than yesterday.', icon: BOLT, color: PINK, of: counter },
  { title: 'Poems', description: 'The ones I know by heart, and the ones I am learning.', icon: HEART, color: PINK, of: reading },
  { title: 'Ideas on the bus', description: 'A field and a button. That is all.', icon: NOTE, color: BLUE, of: quicknote },
  { title: 'Game night', description: 'Whose turn it is to choose, and two dice for the rest.', icon: DICE, color: BLUE, of: picker, languages: ['en', 'ja'], title_localized: { ja: 'ゲームの夜' } },
  { title: 'Coffee', description: 'Too many.', icon: BOLT, color: GREY, of: counter, mine: true, hidden: true, takes: 2 },
  { title: 'Papers to read', description: 'For the seminar: who wrote it, how many pages, and what is left.', icon: BOOK, color: PURPLE, of: reading },
  { title: 'How long is my talk?', description: 'Minutes beside the note, as you write it.', icon: CHART, color: BLUE, of: notestats, tags: ['panel'] },
].map((one) => ({ kind: 'module', tags: PAGE, ...one }));

const PARTS = [
  { title: 'Pots as a pie', description: 'What a whole is made of, with the sum over it.', icon: PIE, of: pots, part: 'whole', takes: 38 },
  { title: 'Month with dots', description: 'A dot on each day when something was written down.', icon: CALENDAR, of: pots, part: 'month', tags: ['calendar'] },
  { title: 'Twenty-five minutes', description: 'Counts down, and says how often that was today.', icon: TIMER, of: focus, part: 'now', takes: 27 },
  { title: 'A line of feelings', description: 'How the last thirty days went.', icon: CHART, of: mood, part: 'line' },
  { title: 'From one to ten', description: 'Pull it, then keep it.', icon: MOOD, of: mood, part: 'tonight' },
  { title: 'A photo and nothing else', description: '', icon: CAMERA, of: plants, part: 'photoField', tags: ['photo'] },
  { title: 'Three columns', description: 'To do, doing, done. Cards can be dragged.', icon: KANBAN, of: week, part: 'board', tags: ['board'], languages: ['en', 'ja'], title_localized: { ja: '3列のボード' }, takes: 31 },
  { title: 'Board and month', description: 'Two tabs over the same tasks.', icon: KANBAN, of: week, part: 'tabs', tags: ['tabs'] },
  { title: 'Week in bars', description: 'The last seven days, with today in another colour.', icon: CHART, of: counter, part: 'days', takes: 12 },
  { title: 'Big number with buttons', description: 'One more, one less, start again.', icon: BOLT, of: counter, part: 'today' },
  { title: 'A line to add something', description: 'A field with a button beside it. Enter works too.', icon: TICK, of: habit, part: 'below', tags: ['row'] },
  { title: 'Habits with their streaks', description: 'A list of cards with a tick, seven dots and the days in a row.', icon: TICK, of: habit, part: 'list', tags: ['list'], languages: ['en', 'ja'], title_localized: { ja: '連続日数つきの習慣リスト' } },
  { title: 'Ring for a book', description: 'How far you are, and ten more pages with one press.', icon: BOOK, of: reading, part: 'progressCard' },
  { title: 'Finished books', description: 'Sorted by the day, with the stars.', icon: STAR, of: reading, part: 'finishedBooks', tags: ['list'] },
  { title: 'New book', description: '', icon: BOOK, of: reading, part: 'newRow', tags: ['row'], mine: true },
  { title: 'Books that are still open', description: 'Title, author, and a bar for the pages.', icon: BOOK, of: reading, part: 'reading', tags: ['list'] },
  { title: 'Progress of the day', description: 'How many of them are done.', icon: CHART, of: habit, part: 'today', tags: ['progress'] },
  { title: 'Stars', description: 'One, two or three, for anything.', icon: STAR, of: reading, part: 'starsField', tags: ['choice'] },
].map((one) => ({ kind: 'part', tags: ['card'], ...one }));

/** What it is, as the maker keeps a project: as it is for one half of them, and packed for the other, as both may be shared. */
async function contentOf({ title, title_localized, description, description_localized, languages: [language] = ['en'], icon, color, of, part }, i) {
  const made = written(of('en'), language);
  const words = Object.fromEntries(Object.entries(made.words).map(([l, all]) => [l, { ...all, ...(title_localized?.[l] && { [title]: title_localized[l] }), ...(description && description_localized?.[l] && { [description]: description_localized[l] }) }]));
  const project = { ...made, name: title.slice(0, NAME), id: idFrom(title), summary: description.length > SUMMARY ? made.summary : description, icon: { name: '', d: icon }, words, ...(color && { color }) };
  const own = part ? takePart(project, part).own : project;
  return i % 2 ? shrink(own) : { json: JSON.stringify(own) };
}

export default () =>
  Promise.all([...MODULES, ...PARTS].map(async (sample, i) => {
    const { icon, color = null, tags, of: _of, part: _part, ...said } = sample;
    return { ...said, card: { icon, color, tags }, content: await contentOf(sample, i) };
  }));
