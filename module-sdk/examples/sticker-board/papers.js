// What a board lies on. A new paper is one more entry here. Boards keep the ids.
//
// day and night are what it looks like in the app's light and dark theme: { paper: its colour, ink: 'dark' or 'light' (what can be read
// on it), c: the colours of its pattern }. tile(c) draws the pattern as SVG in a box of size by size, which repeats in both directions.
const dots = (c) => `<circle cx="12" cy="12" r="1.35" fill="${c[0]}"/>`;
const cloud = (x, y, by, c) => `<path transform="translate(${x} ${y}) scale(${by})" d="M8 26a9 9 0 0 1 1-18A13 13 0 0 1 34 7a10 10 0 0 1 4 19z" fill="${c}"/>`;
const star = (x, y, r, c) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1C.1-.25.25-.1 1 0 .25.1.1.25 0 1-.1.25-.25.1-1 0-.25-.1-.1-.25 0-1z" fill="${c}"/>`;
const tuft = (x, y, c) => `<path transform="translate(${x} ${y})" d="M-5 0q1-6-2-9M0 0v-11M5 0q-1-6 2-9" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
const flower = (x, y, c, middle) => `<g transform="translate(${x} ${y})" fill="${c}"><circle cy="-3.4" r="2.6"/><circle cx="3.2" cy="-1" r="2.6"/><circle cx="2" cy="2.8" r="2.6"/><circle cx="-2" cy="2.8" r="2.6"/><circle cx="-3.2" cy="-1" r="2.6"/><circle r="2" fill="${middle}"/></g>`;
// Specks that are the same every time: [x, y, how long, how it is turned, which colour].
const SPECKS = [[9, 14, 5, 20, 0], [31, 6, 3, 80, 1], [52, 22, 6, 140, 0], [74, 9, 4, 35, 1], [96, 18, 5, 100, 0], [112, 36, 3, 10, 1], [18, 39, 4, 120, 1], [40, 47, 5, 60, 0], [63, 41, 3, 0, 1], [86, 46, 6, 155, 0], [6, 62, 5, 85, 0], [28, 70, 3, 30, 1], [50, 74, 5, 110, 0], [72, 66, 4, 70, 1], [99, 71, 5, 15, 0], [115, 60, 3, 130, 1], [14, 92, 4, 50, 1], [36, 98, 6, 165, 0], [59, 95, 3, 95, 1], [80, 92, 5, 25, 0], [105, 97, 4, 145, 1], [23, 113, 5, 75, 0], [68, 114, 4, 40, 1], [93, 112, 5, 115, 0]];
const specks = (width) => (c) => SPECKS.map(([x, y, long, turn, which]) => `<path transform="translate(${x} ${y}) rotate(${turn})" d="M${-long / 2} 0h${long}" stroke="${c[which]}" stroke-width="${width}" stroke-linecap="round"/>`).join('');

export const PAPERS = [
  { id: 'dots', name: 'Dots', size: 24, tile: dots, day: { paper: '#fbfaf7', ink: 'dark', c: ['#d8d3c8'] }, night: { paper: '#201f1d', ink: 'light', c: ['#45423c'] } },
  { id: 'grid', name: 'Squares', size: 24, tile: (c) => `<path d="M0 .5h24M.5 0v24" stroke="${c[0]}" fill="none"/>`, day: { paper: '#fcfdfd', ink: 'dark', c: ['#dfe8ee'] }, night: { paper: '#1b1f23', ink: 'light', c: ['#2e363d'] } },
  { id: 'lines', name: 'Lines', size: 30, tile: (c) => `<path d="M0 29.5h30" stroke="${c[0]}" fill="none"/>`, day: { paper: '#fffdf4', ink: 'dark', c: ['#c9dbe8'] }, night: { paper: '#22211c', ink: 'light', c: ['#3b434a'] } },
  { id: 'plain', name: 'Plain', size: 0, day: { paper: '#fdfcfa', ink: 'dark' }, night: { paper: '#1d1c1b', ink: 'light' } },
  { id: 'cork', name: 'Cork', size: 120, tile: specks(2.6), day: { paper: '#d9b083', ink: 'dark', c: ['#c4986a', '#e6c49d'] }, night: { paper: '#7d5f43', ink: 'light', c: ['#6b5038', '#8d6e50'] } },
  { id: 'kraft', name: 'Brown paper', size: 120, tile: specks(1), day: { paper: '#dcc6a3', ink: 'dark', c: ['#c9b08a', '#ebdabd'] }, night: { paper: '#6f5d46', ink: 'light', c: ['#5e4e3a', '#806d54'] } },
  { id: 'checks', name: 'Pink checks', size: 40, tile: (c) => `<g fill="${c[0]}" fill-opacity=".34"><path d="M0 0h20v40H0z"/><path d="M0 0h40v20H0z"/></g>`, day: { paper: '#fdf1f1', ink: 'dark', c: ['#f3b9c0'] }, night: { paper: '#3a262b', ink: 'light', c: ['#7a4652'] } },
  { id: 'sky', name: 'Sky', size: 180, tile: (c) => cloud(18, 22, 1.25, c[0]) + cloud(104, 92, 1.5, c[0]) + cloud(30, 130, 0.8, c[0]), day: { paper: '#cde7f8', ink: 'dark', c: ['#e2f2fc'] }, night: { paper: '#20344c', ink: 'light', c: ['#293f5a'] } },
  { id: 'meadow', name: 'Meadow', size: 140, tile: (c) => tuft(24, 30, c[0]) + tuft(98, 60, c[0]) + tuft(48, 112, c[0]) + flower(66, 24, c[1], c[2]) + flower(20, 78, c[1], c[2]) + flower(118, 116, c[1], c[2]), day: { paper: '#cfe6b4', ink: 'dark', c: ['#b4d392', '#ffffff', '#ffd45c'] }, night: { paper: '#2a402b', ink: 'light', c: ['#38543a', '#6f8a69', '#a99448'] } },
  { id: 'night', name: 'Night', size: 160, tile: (c) => star(26, 30, 5, c[0]) + star(112, 18, 3.5, c[1]) + star(84, 74, 6, c[0]) + star(140, 96, 4, c[1]) + star(38, 112, 4, c[1]) + star(104, 138, 4.5, c[0]) + `<circle cx="60" cy="52" r="1.2" fill="${c[1]}"/><circle cx="134" cy="52" r="1.2" fill="${c[1]}"/><circle cx="16" cy="76" r="1.2" fill="${c[1]}"/><circle cx="70" cy="122" r="1.2" fill="${c[1]}"/>`, day: { paper: '#2b3866', ink: 'light', c: ['#ffe9a8', '#7f8fc9'] }, night: { paper: '#1a2242', ink: 'light', c: ['#d9c587', '#53619a'] } },
  { id: 'chalk', name: 'Chalkboard', size: 240, tile: (c) => `<g fill="none" stroke="${c[0]}" stroke-width="16" stroke-linecap="round" stroke-opacity=".5"><path d="M34 60q50-22 96-6M140 168q36-16 70 4M30 190q24-10 46-4"/></g>`, day: { paper: '#31524a', ink: 'light', c: ['#3a5d54'] }, night: { paper: '#223933', ink: 'light', c: ['#29433c'] } },
  { id: 'table', name: 'Wooden table', size: 240, tile: (c) => `<g fill="none" stroke="${c[0]}" stroke-width="2.5"><path d="M0 1.2h240M0 81.2h240M0 161.2h240M70 1v80M190 81v80M30 161v80"/></g><g fill="none" stroke="${c[1]}" stroke-width="2" stroke-linecap="round"><path d="M92 26q40-6 84 2M100 52q30 5 64-1M14 38q18-4 36 0M20 108q44 7 92-2M36 134q50-7 108 0M208 118q10-3 20 0M60 190q50-6 104 2M84 216q46 6 118-1M186 184q14-3 30 0"/></g>`, day: { paper: '#e3bf90', ink: 'dark', c: ['#c99f6b', '#d6af7d'] }, night: { paper: '#6a4d35', ink: 'light', c: ['#523a27', '#5d432e'] } },
];

export const INK = { dark: '#2f2b27', light: '#f4f0e8' };

/** The paper with this id (the first when there is none) as it looks in this theme: { id, name, colour, ink, size, tile }. tile: an
 *  address for a picture of `size` by `size`, or null. */
export function paperOf(id, dark) {
  const it = PAPERS.find((p) => p.id === id) || PAPERS[0];
  const { paper, ink, c } = dark ? it.night : it.day;
  const tile = it.tile && `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${it.size}" height="${it.size}" viewBox="0 0 ${it.size} ${it.size}">${it.tile(c)}</svg>`)}`;
  return { id: it.id, name: it.name, colour: paper, ink: INK[ink], light: ink === 'dark', size: it.size, tile: tile || null };
}
/** How often the pattern doubles so that it stays readable from far away. */
export const doubled = (zoom) => 2 ** Math.max(0, Math.ceil(Math.log2(0.7 / zoom)));
