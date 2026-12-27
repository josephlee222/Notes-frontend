// The land the plants stand on: a hill for each week, one before the other, with the sky and what is far away behind them.
// As pictures in SVG for one size of the garden. The colours are in garden.css, by day and by night.
import { between, random } from './random.js';

const n = (x) => Math.round(x * 10) / 10;

/**
 * Where everything is, for a garden `width` by `height` with so many weeks. seed: every month has hills of its own; covered: how
 * much of its foot lies under something else.
 *   sky      how high the sky is
 *   row      from one hill to the next
 *   column   a day's width; edge: what is left beside the days
 *   scale    of the plants
 *   crest(week, x)   the height of a hill's top edge (from the top) at x
 *   root(week, x)    where a plant stands on it
 */
export function measure(width, height, weeks, seed, covered = 0) {
  const r = random(`hills ${seed}`);
  const edge = Math.max(6, width * 0.02);
  const column = (width - edge * 2) / 7;
  const foot = 24 + covered; // the names of the weekdays, under the last week
  const sky = Math.max(70, height * 0.2);
  const row = (height - sky - foot) / weeks;
  // (The tallest plant ends below the number of the day behind it.)
  const scale = Math.max(0.34, Math.min(column / 58, (row - 17) / 76, 1.6));
  const high = Math.min(7, row * 0.1);
  const [start, slope, waves] = [r() * 6.3, between(r, -0.5, 0.5), between(r, 0.7, 1.05)];
  const crest = (week, x) => {
    const at = x / width;
    // The hills lie alike, so none of them hides the numbers of the one behind it.
    return sky + week * row + Math.sin(start + at * 6.3 * waves + week * 0.55) * high + (at - 0.5) * slope * high * 2;
  };
  // (With so much hill below that the number under it isn't cut off by the next one.)
  const root = (week, x) => crest(week, x) + Math.min(row * 0.6, row - 25);
  return { width, height, weeks, edge, column, sky, row, scale, crest, root, middle: (weekday) => edge + column * (weekday + 0.5) };
}

/** A soft line through points. */
function through(points) {
  const [first, ...rest] = points;
  let d = `M${n(first[0])} ${n(first[1])}`;
  let last = first;
  rest.forEach((p, i) => {
    const next = rest[i + 1];
    const to = next ? [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2] : p;
    d += `Q${n(p[0])} ${n(p[1])} ${n(to[0])} ${n(to[1])}`;
    last = to;
  });
  return { d, last };
}
/** How far a hill goes on beside the garden: it shows when the land is pulled aside. */
const BESIDE = 60;
const edgeOf = (land, week, top) => {
  const steps = 14;
  const wide = land.width + BESIDE * 2;
  return through(Array.from({ length: steps + 1 }, (_, i) => ((x) => [x, land.crest(week, x) - top])((i / steps) * wide - BESIDE)));
};

/** Three blades of grass at x,y. */
const tuft = (x, y, size) => `M${n(x - 1.4 * size)} ${n(y)}q${n(-0.6 * size)} ${n(-3.4 * size)} ${n(-3 * size)} ${n(-5 * size)}q${n(0.2 * size)} ${n(3 * size)} ${n(1.6 * size)} ${n(5 * size)}zM${n(x - 0.9 * size)} ${n(y)}q${n(-0.4 * size)} ${n(-4.6 * size)} ${n(0.9 * size)} ${n(-7.4 * size)}q${n(1.2 * size)} ${n(3.6 * size)} ${n(0.9 * size)} ${n(7.4 * size)}zM${n(x + 1.4 * size)} ${n(y)}q${n(0.6 * size)} ${n(-3 * size)} ${n(3.2 * size)} ${n(-4.4 * size)}q${n(-0.4 * size)} ${n(2.8 * size)} ${n(-1.8 * size)} ${n(4.4 * size)}z`;

/** A week's hill, from `top` down to the foot of the garden (`deep` high): its ground, its lit edge and some grass. */
export function hill(land, week, top, deep, seed) {
  const r = random(`grass ${seed} ${week}`);
  const { d, last } = edgeOf(land, week, top);
  const size = Math.max(0.9, land.scale);
  // Between the days, where the plants leave it to be seen.
  const grass = [];
  for (let i = 0; i <= 7; i++) {
    if (r() < 0.45) continue;
    const x = land.edge + land.column * (i + between(r, -0.16, 0.16));
    grass.push(tuft(x, land.crest(week, x) - top + land.row * between(r, 0.02, 0.34) + 3, size * between(r, 0.7, 1.05)));
  }
  return (
    `<path class="ground" d="${d}L${n(last[0])} ${n(deep)}L${-BESIDE} ${n(deep)}Z"/>` +
    `<path class="shade" d="${d}L${n(last[0])} ${n(deep)}L${-BESIDE} ${n(deep)}Z" fill="url(#shade)"/>` +
    `<path class="crest" d="${d}"/>` +
    `<path class="grass" d="${grass.join('')}"/>`
  );
}
/** The shade of the hills: light at the top, darker down where the next one starts. Once for the whole garden. */
export const SHADE = '<defs><linearGradient id="shade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="110"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".06"/></linearGradient></defs>';

const tree = (x, y, size, r) => {
  const w = between(r, 7, 9) * size;
  const h = between(r, 17, 22) * size;
  return `<path class="trunk" d="M${n(x)} ${n(y + 2)}v${n(-h * 0.6)}"/><ellipse class="crown" cx="${n(x)}" cy="${n(y - h * 0.62)}" rx="${n(w)}" ry="${n(h * 0.5)}"/><ellipse class="crown-lit" cx="${n(x - w * 0.22)}" cy="${n(y - h * 0.72)}" rx="${n(w * 0.55)}" ry="${n(h * 0.3)}"/>`;
};

/** What is far away: two lines of hills, some trees and a garden house with a light in its window. */
export function distance(land, seed) {
  const r = random(`far ${seed}`);
  const { width, sky } = land;
  const size = Math.min(1.5, Math.max(1, width / 460));
  const lineAt = (up, high, from, waves) => (x) => sky - up - (Math.sin(from + (x / width) * 6.3 * waves) * 0.5 + 0.5) * high;
  const back = lineAt(20 * size, 26 * size, r() * 6.3, between(r, 0.8, 1.2));
  const front = lineAt(2, 15 * size, r() * 6.3, between(r, 0.55, 0.8));
  const shape = (at) => {
    const { d, last } = through(Array.from({ length: 11 }, (_, i) => [((i / 10) * 1.04 - 0.02) * width, at((i / 10) * width)]));
    // (To where the green behind the land begins, in garden.css: it shows while another month comes in.)
    return `${d}L${n(last[0])} ${n(sky + 14)}L${n(-0.02 * width)} ${n(sky + 14)}Z`;
  };
  // The house on one side, most of the trees on the other.
  const left = r() < 0.5;
  const hx = width * (left ? between(r, 0.14, 0.24) : between(r, 0.72, 0.82));
  const hy = front(hx) + 3;
  const house = `<g transform="translate(${n(hx)} ${n(hy)}) scale(${n(size * 10) / 10})"><path class="wall" d="M-11 2V-11L0 -19L11 -11V2Z"/><path class="wall-dark" d="M3 2V-16.8L11 -11V2Z"/><path class="roof" d="M-13.5 -9.6L0 -20.6L13.5 -9.6L12 -7.6L0 -17.2L-12 -7.6Z"/><path class="chimney" d="M5.4 -18.8h3v6l-3 -2.4z"/><path class="door" d="M-7.6 2V-6.4a2.2 2.2 0 0 1 4.4 0V2Z"/><rect class="window" x="-1.2" y="-8.6" width="4.6" height="4.6" rx=".8"/><path class="bars" d="M1.1 -8.6v4.6M-1.2 -6.3h4.6"/></g>`;
  const trees = [];
  for (let i = 0; i < 5; i++) {
    const x = width * (left ? between(r, 0.5, 0.98) : between(r, 0.02, 0.5));
    trees.push([x, tree(x, front(x) + 2, size * between(r, 0.7, 1.05), r)]);
  }
  const beside = hx + (left ? 1 : -1) * 21 * size;
  trees.push([beside, tree(beside, front(beside) + 2, size * 0.95, r)]);
  return `<path class="far" d="${shape(back)}"/>${trees.map(([, t]) => t).join('')}<path class="near" d="${shape(front)}"/>${house}`;
}

/** The stars of a night: x and y in percent, and their size. */
export const stars = (seed, count = 34) => {
  const r = random(`stars ${seed}`);
  return Array.from({ length: count }, () => ({ x: r() * 100, y: 100 * r() ** 1.3 * 0.86, size: between(r, 0.6, 1.5), bright: between(r, 0.35, 0.95) }));
};
