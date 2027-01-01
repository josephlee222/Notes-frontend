// The notes that a module is tried with: as those of module-sdk/preview/samples.js, which are for developers, but in the person's language. With and without a title, labels, checklists,
// a picture, a colour, locked, shared to view. The labels keep their English names: a module may look for notes with them.
import { dayOffset } from '../due';
import { t } from '../i18n';

const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#f2b233"/><circle cx="160" cy="100" r="60" fill="#8a5a00"/></svg>')}`;
const lines = (...all) => all.join('\n');
const by = (n) => ` 📅 ${dayOffset(n)}`; // (in so many days)

export const madeUpNotes = () => [
  { title: t('Groceries'), tags: ['Home'], content: lines(`- [x] ${t('Rice')}`, `- [ ] ${t('Eggs')}`, `- [ ] ${t('Coffee beans')}`) },
  {
    title: t('Trip to Kyoto'),
    tags: ['Travel/Japan'],
    color: 'green',
    content: lines(t('Trains, gardens and too much matcha.'), '', `- [ ] ${t('Book the hotel')}${by(2)}`, `- [ ] ${t('Buy the rail pass')}${by(9)}`),
  },
  { title: t('Pancakes'), tags: ['Recipes'], content: lines(`![${t('Pancakes')}](${PICTURE})`, '', t('200 g flour, 2 eggs, 300 ml milk. Rest the batter for half an hour.')) },
  { title: t('Tomato soup'), tags: ['Recipes'], content: t('Roast the tomatoes first. Onion, garlic, a little sugar, basil at the end.') },
  {
    title: t('Meeting with the school'),
    tags: ['Work'],
    pinned: true,
    content: lines(t('Questions about the new timetable.'), '', `- [x] ${t('Send the agenda')}`, `- [ ] ${t('Ask about the library')}${by(-1)}`),
  },
  { title: '', tags: [], content: t('The best ideas come on the bus.') },
  {
    title: t('A rather long title, to see what happens where there is not enough room for all of it on a small phone'),
    tags: ['Work', 'Ideas'],
    content: t('It should break or end with dots, and never make the page wider than the screen.'),
  },
  { title: t('Diary'), tags: ['Private'], locked: true, content: '' },
  { title: t('Plan for the garden'), tags: ['Home'], permission: 'view', content: t('Shared with you to read. Tomatoes along the wall, herbs near the kitchen.') },
  { title: '読書メモ', tags: ['Ideas'], color: 'blue', content: '「雪国」を読み終えた。冒頭の一文がとても美しい。' }, // i18n-ignore (somebody who reads in Japanese)
  { title: t('Old plan'), tags: ['Work'], archived: true, content: t('Done long ago.') },
];
