// The five moods and what each one plants. In the order they are offered: the better the day, the taller the plant, so a
// garden can be read from its heights too, not only from its colours.
//
// What is kept of a mood is its number, so that must stay as it is. Another plant for a mood is a drawing in plants.js, a
// flower for the small gardens of a year in year.js, and its name here.
export const MOODS = [
  { id: 1, name: 'Rough', day: 'A rough day', plant: 'mushrooms' },
  { id: 2, name: 'Low', day: 'A low day', plant: 'bluebell' },
  { id: 3, name: 'Okay', day: 'An okay day', plant: 'daisies' },
  { id: 4, name: 'Good', day: 'A good day', plant: 'tulip' },
  { id: 5, name: 'Great', day: 'A great day', plant: 'sunflower' },
];
export const moodOf = (id) => MOODS.find((m) => m.id === id) || null;
