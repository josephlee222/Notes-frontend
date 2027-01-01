// The notes that the preview starts with: with and without a title, labels, checklists, a picture, a colour, locked, shared to view.
const day = (n) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#f2b233"/><circle cx="160" cy="100" r="60" fill="#8a5a00"/></svg>')}`;

export const SAMPLES = [
  { title: 'Groceries', tags: ['Home'], content: '- [x] Rice\n- [ ] Eggs\n- [ ] Coffee beans' },
  { title: 'Trip to Kyoto', tags: ['Travel/Japan'], color: 'green', content: `Trains, gardens and too much matcha.\n\n- [ ] Book the hotel 📅 ${day(2)}\n- [ ] Rail pass 📅 ${day(9)}` },
  { title: 'Pancakes', tags: ['Recipes'], content: `![Pancakes](${picture})\n\n200 g flour, 2 eggs, 300 ml milk. Rest the batter for half an hour.` },
  { title: 'Tomato soup', tags: ['Recipes'], content: 'Roast the tomatoes first. Onion, garlic, a little sugar, basil at the end.' },
  { title: 'Meeting with the school', tags: ['Work'], pinned: true, content: `Questions about the new timetable.\n\n- [x] Send the agenda\n- [ ] Ask about the library 📅 ${day(-1)}` },
  { title: '', tags: [], content: 'The best ideas come on the bus.' },
  { title: 'A rather long title, to see what happens where there is not enough room for all of it on a small phone', tags: ['Work', 'Ideas'], content: 'It should break or end with dots, and never make the page wider than the screen.' },
  { title: 'Diary', tags: ['Private'], locked: true, content: 'secret' },
  { title: 'Plan for the garden', tags: ['Home'], permission: 'view', content: 'Shared with you to read. Tomatoes along the wall, herbs near the kitchen.' },
  { title: '読書メモ', tags: ['Ideas'], color: 'blue', content: '「雪国」を読み終えた。冒頭の一文がとても美しい。' },
  { title: 'Old plan', tags: ['Work'], archived: true, content: 'Done long ago.' },
];
