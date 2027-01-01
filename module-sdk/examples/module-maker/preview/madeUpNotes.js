// The notes to try a module with: as those of module-sdk/preview/samples.js, which are for developers, but in the person's language. With and without a title, labels,
// checklists, a picture, a colour, locked, shared to view. The labels keep their English names, because the examples of the guide look for notes with them.
import { addDays, today } from 'notes-kit';
import { t } from 'notes-kit/react';

const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#f2b233"/><circle cx="160" cy="100" r="60" fill="#8a5a00"/></svg>')}`;
const lines = (...all) => all.join('\n');
const task = (text, { done, day } = {}) => `- [${done ? 'x' : ' '}] ${text}${day == null ? '' : ` 📅 ${addDays(today(), day)}`}`;

export const madeUpNotes = () => [
  { title: t('Groceries'), tags: ['Home'], content: lines(task(t('Rice'), { done: true }), task(t('Eggs')), task(t('Coffee beans'))) },
  { title: t('Trip to Kyoto'), tags: ['Travel/Japan'], color: 'green', content: lines(t('Trains, gardens and too much matcha.'), '', task(t('Book the hotel'), { day: 2 }), task(t('Buy the rail pass'), { day: 9 })) },
  { title: t('Pancakes'), tags: ['Recipes'], content: lines(`![${t('Pancakes')}](${PICTURE})`, '', t('200 g flour, 2 eggs, 300 ml milk. Rest the batter for half an hour.')) },
  { title: t('Tomato soup'), tags: ['Recipes'], content: t('Roast the tomatoes first. Onion, garlic, a little sugar, basil at the end.') },
  { title: t('Meeting with the school'), tags: ['Work'], pinned: true, content: lines(t('Questions about the new timetable.'), '', task(t('Send the agenda'), { done: true }), task(t('Ask about the library'), { day: -1 })) },
  { title: '', tags: [], content: t('The best ideas come on the bus.') },
  { title: t('A rather long title, to see what happens where there is not enough room for all of it on a small phone'), tags: ['Work', 'Ideas'], content: t('It should break or end with dots, and never make the page wider than the screen.') },
  { title: t('Diary'), tags: ['Private'], locked: true, content: '' },
  { title: t('Plan for the garden'), tags: ['Home'], permission: 'view', content: t('Shared with you to read. Tomatoes along the wall, herbs near the kitchen.') },
  { title: '読書メモ', tags: ['Ideas'], color: 'blue', content: '「雪国」を読み終えた。冒頭の一文がとても美しい。' },
  { title: t('Old plan'), tags: ['Work'], archived: true, content: t('Done long ago.') },
];
