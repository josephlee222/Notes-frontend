// The animals that come to a month's garden, one after the other, the more of its days have a plant. They follow from the days
// alone, so nothing has to be kept of them, and a month one looks back on still has its own.
//
// Each is a picture that stands on 0,0, about 24 wide. `at` is where it goes: on which hill (0 to 1, from the back to the front),
// between which days (0 to 1 from left to right), and whether it looks over the hill from behind. `came` is said when it comes.
export const VISITORS = [
  {
    id: 'butterfly',
    name: 'Butterfly',
    came: 'A butterfly found your garden',
    days: 3,
    at: null, // it flies (garden.js)
    drawing:
      '<g class="wing"><path d="M0 -8C-3 -17 -13 -18 -13 -11C-13 -6.5 -6 -5.5 0 -7Z" fill="#ff9f3c"/><path d="M0 -7C-6 -6 -10 -3 -8.4 0.4C-6.6 3.6 -1.4 -1 0 -5Z" fill="#f27f2b"/><circle cx="-9.4" cy="-11.6" r="1.7" fill="#ffe2ae"/></g>' +
      '<g class="wing"><path d="M0 -8C3 -17 13 -18 13 -11C13 -6.5 6 -5.5 0 -7Z" fill="#ff9f3c"/><path d="M0 -7C6 -6 10 -3 8.4 0.4C6.6 3.6 1.4 -1 0 -5Z" fill="#f27f2b"/><circle cx="9.4" cy="-11.6" r="1.7" fill="#ffe2ae"/></g>' +
      '<path d="M0 -10.5V-1.5" stroke="#4a3426" stroke-width="2" stroke-linecap="round"/><path d="M-0.4 -10.6Q-1.4 -14 -3.6 -14.6M0.4 -10.6Q1.4 -14 3.6 -14.6" fill="none" stroke="#4a3426" stroke-width=".8" stroke-linecap="round"/>',
  },
  {
    id: 'snail',
    name: 'Snail',
    came: 'A snail moved into your garden',
    days: 7,
    at: { hill: 0.45, x: 0.29 },
    drawing:
      '<path d="M-12 1.4C-8 -0.6 -4 -1.4 1 -1.4C5 -1.4 6.4 -3 6.8 -6.4C7 -9.4 11.4 -9.6 12 -6.4C12.6 -2.2 9.4 1.6 4 1.6H-11.4Z" fill="#e3bf94"/>' +
      '<path d="M8.4 -8.4L7.4 -13M10.8 -8.2L12.6 -12.4" stroke="#e3bf94" stroke-width="1.2" stroke-linecap="round"/><circle cx="7.3" cy="-13.2" r="1" fill="#4a3426"/><circle cx="12.8" cy="-12.7" r="1" fill="#4a3426"/>' +
      '<circle cx="-1.6" cy="-7.6" r="7.4" fill="#b9694a"/><path d="M-1.6 -7.6m0 -4.8a4.8 4.8 0 1 0 4.8 4.8a3.2 3.2 0 1 0 -5.4 1.6" fill="none" stroke="#e6a27f" stroke-width="1.5" stroke-linecap="round"/>',
  },
  {
    id: 'bird',
    name: 'Bird',
    came: 'A bird likes your garden',
    days: 12,
    at: { hill: 0.2, x: 0.72 },
    drawing:
      '<path d="M-3 -2V1.6M1 -2V1.6" stroke="#8a5f35" stroke-width="1.1" stroke-linecap="round"/><path d="M-7 -6L-15 -3.4L-14 -7.2L-7 -10Z" fill="#54708a"/>' +
      '<path d="M-9 -7C-9 -13 -4 -14.6 0 -14.6C1.4 -18.4 9 -18.6 9 -12.4C9 -5 4.6 -1.4 -1 -1.4C-5.6 -1.4 -9 -3.4 -9 -7Z" fill="#6e8fac"/><path d="M8.8 -11C8.8 -5 4.6 -1.4 0 -1.4C-0.6 -6 3 -11.4 8.8 -11Z" fill="#ee8a4d"/>' +
      '<path d="M-7.6 -8C-4 -11 1 -10.4 1.4 -8.4C0 -4.6 -5 -4.2 -7.6 -8Z" fill="#54708a"/><path d="M8.8 -13.6L12.6 -12.4L8.8 -11.2Z" fill="#e8a93c"/><circle cx="5.8" cy="-13.6" r="1" fill="#23303a"/>',
  },
  {
    id: 'hedgehog',
    name: 'Hedgehog',
    came: 'A hedgehog came to live in your garden',
    days: 18,
    at: { hill: 1, x: 0.57 },
    drawing:
      '<path d="M-12 1.6C-14.6 -4 -12.4 -8 -11 -9L-11.6 -11.6L-8.4 -11L-7.8 -13.8L-5 -12.4L-3.2 -15L-1 -12.8L1.6 -14.6L2.8 -11.6L5.6 -12L5.4 -8.8L7.6 -7.4L5 1.6Z" fill="#7b5b45"/>' +
      '<path d="M-10 0.6C-11 -3.6 -9 -7.6 -4 -9.4C-5 -5.6 -4 -2 -2 0.8Z" fill="#94715a"/><path d="M1.6 1.8C1 -4 4 -7.6 7 -7C9.4 -6.4 12 -2.4 14.4 -0.8C14.6 1 12 1.8 10 1.8Z" fill="#ecd0ab"/>' +
      '<circle cx="14.2" cy="-0.6" r="1.3" fill="#3a2b22"/><circle cx="8" cy="-3.6" r="1" fill="#3a2b22"/><path d="M-7 1.6h3M3 1.8h3" stroke="#d9b98f" stroke-width="1.8" stroke-linecap="round"/>',
  },
  {
    id: 'rabbit',
    name: 'Rabbit',
    came: 'A rabbit is looking over your hill',
    days: 24,
    at: { hill: 0.7, x: 0.86, behind: true },
    drawing:
      '<path d="M-5.6 -13C-9.6 -22 -8.6 -29 -6 -29C-2.8 -29 -1.6 -21 -2 -13.6Z" fill="#d8c8b4"/><path d="M5 -13C8.6 -20.6 12.4 -25.6 9.6 -27C6.4 -28.4 2 -21 1.6 -13.8Z" fill="#cbb9a3"/><path d="M-5 -15C-7 -21 -6.8 -26.4 -5.8 -26.4C-4.2 -26.4 -3.2 -20.6 -3.4 -15Z" fill="#eeb7ab"/>' +
      '<path d="M-10.4 -5C-10.4 -12 -5.6 -15.4 0 -15.4C5.6 -15.4 10.4 -12 10.4 -5C10.4 2 6 6 0 6C-6 6 -10.4 2 -10.4 -5Z" fill="#d8c8b4"/><ellipse cx="0" cy="-2" rx="5.6" ry="4.6" fill="#efe5d8"/>' +
      '<circle cx="-5" cy="-7.4" r="1.3" fill="#3a2b22"/><circle cx="5" cy="-7.4" r="1.3" fill="#3a2b22"/><path d="M-1.4 -4.8h2.8L0 -3.2Z" fill="#c9786c"/><path d="M0 -3.2V-1.8M0 -1.8Q-1.4 -0.6 -2.4 -1.6M0 -1.8Q1.4 -0.6 2.4 -1.6" fill="none" stroke="#8a6d5c" stroke-width=".7" stroke-linecap="round"/>',
  },
];
export const VISITOR_BOX = { x: -16, y: -30, width: 32, height: 36 };

/** Who is there in a month with so many planted days. */
export const visitorsFor = (days) => VISITORS.filter((v) => days >= v.days);
/** Who comes next, with how many more days that takes; null when all are there. */
export function nextVisitor(days) {
  const next = VISITORS.find((v) => days < v.days);
  return next ? { ...next, left: next.days - days } : null;
}
