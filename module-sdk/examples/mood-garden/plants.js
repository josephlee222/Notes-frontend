// Draws the plants. Each is a picture in SVG that stands on 0,0 and grows up from there, about 76 high at most, drawn from
// a seed, so no two days have the same one. Only text comes out of here: nothing in it is ever typed by a person.
//
// A plant is made of a part that sways (`stem`) and what opens last (`bloom`), which garden.css moves. Greens are variables, darker at
// night; flowers keep their colours.
import { between, pick, random } from './random.js';

const n = (x) => Math.round(x * 10) / 10;
const TURN = Math.PI * 2;

const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
const line = (d, stroke, width) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
const dot = (x, y, r, fill, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${more}/>`;
const bloom = (x, y, inner, turn = 0) => `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${n(turn)})` : ''}"><g class="bloom">${inner}</g></g>`;

/** A leaf or a petal: from x,y in the direction `angle` (0 is up, clockwise, in degrees), `long` and `wide`. `at`: where it
 *  is widest, from 0 to 1; `bend` moves its tip sideways. */
function blade(x, y, angle, long, wide, { at = 0.45, bend = 0 } = {}) {
  const a = (angle / 360) * TURN;
  const [ux, uy] = [Math.sin(a), -Math.cos(a)];
  const to = (along, aside) => `${n(x + ux * along - uy * aside)} ${n(y + uy * along + ux * aside)}`;
  return `M${n(x)} ${n(y)}Q${to(long * at, -wide + bend / 2)} ${to(long, bend)}Q${to(long * at, wide + bend / 2)} ${n(x)} ${n(y)}Z`;
}
/** A leaf with one half in the light. */
function leaf(x, y, angle, long, wide, options) {
  const { at = 0.45, bend = 0 } = options || {};
  const a = (angle / 360) * TURN;
  const [ux, uy] = [Math.sin(a), -Math.cos(a)];
  const to = (along, aside) => `${n(x + ux * along - uy * aside)} ${n(y + uy * along + ux * aside)}`;
  const half = `M${n(x)} ${n(y)}Q${to(long * at, -wide + bend / 2)} ${to(long, bend)}Q${to(long * at, bend * 0.4)} ${n(x)} ${n(y)}Z`;
  return path(blade(x, y, angle, long, wide, options), 'var(--leaf)') + path(half, 'var(--leaf-lit)');
}
/** Petals around 0,0. */
const ring = (count, long, wide, turn = 0, options) => Array.from({ length: count }, (_, i) => blade(0, 0, turn + (i * 360) / count, long, wide, options)).join('');

/** A point on the curve of a stem (cubic Bezier), and its direction there in degrees from up. */
function along([p0, p1, p2, p3], t) {
  const u = 1 - t;
  const at = (i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i];
  const slope = (i) => 3 * u * u * (p1[i] - p0[i]) + 6 * u * t * (p2[i] - p1[i]) + 3 * t * t * (p3[i] - p2[i]);
  return { x: at(0), y: at(1), angle: (Math.atan2(slope(0), -slope(1)) / TURN) * 360 };
}
const curve = ([p0, p1, p2, p3]) => `M${n(p0[0])} ${n(p0[1])}C${[p1, p2, p3].map((p) => `${n(p[0])} ${n(p[1])}`).join(' ')}`;
/** A stem that leans over by `lean` at the height `high`. */
const stemOf = (high, lean, from = 0) => [[from, 3], [from, -high * 0.4], [from + lean * 1.2, -high * 0.62], [from + lean, -high]];

const SUN = [['#ffb300', '#e08900', '#5a3a1c'], ['#ffc42e', '#ee9a00', '#63401f'], ['#f7a01b', '#cf7410', '#4a2d17'], ['#ffd257', '#f0a818', '#6b4522']];
function sunflower(r) {
  const [petal, behind, heart] = pick(r, SUN);
  const high = between(r, 47, 58);
  const stem = stemOf(high, between(r, -7, 7));
  const count = Math.round(between(r, 12, 15));
  const long = between(r, 16, 18.5);
  const side = r() < 0.5 ? 1 : -1;
  const [low, mid] = [along(stem, between(r, 0.26, 0.34)), along(stem, between(r, 0.5, 0.6))];
  const top = along(stem, 1);
  return (
    line(curve(stem), 'var(--stem)', 3.4) +
    leaf(low.x, low.y, side * 62, between(r, 19, 23), 9.5, { at: 0.35, bend: side * 4 }) +
    leaf(mid.x, mid.y, side * -58, between(r, 15, 19), 8, { at: 0.35, bend: side * -4 }) +
    bloom(
      top.x,
      top.y,
      path(ring(count, long + 0.5, 4.6, 180 / count, { at: 0.55 }), behind) +
        path(ring(count, long - 1, 4.4, 0, { at: 0.55 }), petal) +
        dot(0, 0, 8.2, heart) +
        `<circle r="5.6" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.7" stroke-dasharray="1.6 1.33" stroke-linecap="round"/>` +
        dot(0, 0, 3.1, '#000', ' fill-opacity=".2"'),
      between(r, -10, 10),
    )
  );
}

const TULIP = [['#f0785a', '#d95b41', '#f79a7c'], ['#ee7f95', '#d9617b', '#f7a3b3'], ['#e5574f', '#c43f3c', '#f07d70'], ['#f59a6b', '#dd7a4b', '#fbbb93'], ['#d977ab', '#bd5890', '#ea9dc6']];
function tulipHead([petal, behind, lit], size) {
  const s = (d) => d.replace(/-?\d+(\.\d+)?/g, (x) => n(x * size));
  return (
    path(s('M0 1C-7 -5 -6.5 -17 0 -23C6.5 -17 7 -5 0 1Z'), behind) +
    path(s('M0 1C-11 1 -12.5 -11 -8.5 -21C-4 -18 1.5 -9 1 1Z'), petal) +
    path(s('M0 1C11 1 12.5 -11 8.5 -21C4 -18 -1.5 -9 -1 1Z'), petal) +
    path(s('M0 1C-7 -1 -6.5 -10 0 -16.5C6.5 -10 7 -1 0 1Z'), lit)
  );
}
function tulip(r) {
  const colours = pick(r, TULIP);
  const side = r() < 0.5 ? 1 : -1;
  const two = r() < 0.4;
  const high = between(r, 40, 48);
  const stem = stemOf(high, side * between(r, 1, 5), two ? side * 2 : 0);
  const top = along(stem, 1);
  let small = '';
  if (two) {
    const other = stemOf(high * between(r, 0.6, 0.72), side * -between(r, 9, 12), side * -1);
    const tip = along(other, 1);
    small = line(curve(other), 'var(--stem)', 2.6) + bloom(tip.x, tip.y, tulipHead(colours, 0.76), tip.angle * 0.7);
  }
  return (
    small +
    leaf(-1, 3, side * -20, between(r, 32, 38), 8.5, { bend: side * -6 }) +
    line(curve(stem), 'var(--stem)', 3) +
    bloom(top.x, top.y, tulipHead(colours, 1), top.angle * 0.7) +
    leaf(1, 3, side * 24, between(r, 25, 31), 8, { bend: side * 7 })
  );
}

const DAISY = [['#fffdf6', '#e6e2d3', '#f5b52e'], ['#fff6e3', '#ecdcba', '#f0a51f'], ['#fdf1f3', '#edd3d9', '#f2b53a']];
/** A petal with a round end. */
const round = (count, long, wide, turn) => Array.from({ length: count }, (_, i) => {
  const a = ((turn + (i * 360) / count) / 360) * TURN;
  const to = (up, aside) => `${n(Math.sin(a) * up + Math.cos(a) * aside)} ${n(-Math.cos(a) * up + Math.sin(a) * aside)}`;
  return `M0 0C${to(long * 0.4, -wide * 0.7)} ${to(long * 0.98, -wide * 1.25)} ${to(long, 0)}C${to(long * 0.98, wide * 1.25)} ${to(long * 0.4, wide * 0.7)} 0 0Z`;
}).join('');
function daisyHead([petal, behind, heart], size, turn) {
  return path(round(9, 9.8 * size, 2.5 * size, turn + 20), behind) + path(round(9, 9.4 * size, 2.5 * size, turn), petal) + dot(0, 0, 3.1 * size, heart) + dot(-0.7 * size, -0.8 * size, 1.4 * size, '#fff', ' fill-opacity=".35"');
}
function daisies(r) {
  const colours = pick(r, DAISY);
  const side = r() < 0.5 ? 1 : -1;
  const parts = [];
  const plan = [
    [side * -between(r, 11, 14), between(r, 19, 24), 0.8],
    [side * between(r, 9, 13), between(r, 22, 28), 0.88],
    [side * between(r, -3, 1), between(r, 33, 40), 1.05],
  ];
  for (const [lean, high, size] of plan) {
    const stem = stemOf(high, lean, lean * 0.12);
    const top = along(stem, 1);
    parts.push(line(curve(stem), 'var(--stem)', 2.2) + bloom(top.x, top.y, daisyHead(colours, size, r() * 45), 0));
  }
  return leaf(-1, 3, -66, between(r, 15, 18), 5.5, { bend: -3 }) + leaf(1, 3, 64, between(r, 15, 18), 5.5, { bend: 3 }) + parts.join('') + leaf(-1, 3, -26, between(r, 13, 16), 5) + leaf(1, 3, 30, between(r, 12, 15), 5);
}

const BELL = [['#6f8fd6', '#5673bd', '#93aee8'], ['#8a84d8', '#6c66bd', '#aca7ea'], ['#5f9fd0', '#4682b3', '#89bfe3'], ['#7d79c9', '#5f5aae', '#a19dde']];
function bell([petal, behind, lit], size) {
  const s = (d) => d.replace(/-?\d+(\.\d+)?/g, (x) => n(x * size));
  return path(s('M-4.6 9C-2.6 10.6 2.6 10.6 4.6 9L3 7.4L-3 7.4Z'), behind) + path(s('M0 -0.5C-4.6 0 -4.2 5 -6.2 9.6C-4.6 10.6 -3 9.8 -2.2 8.6C-1.2 10.6 1.2 10.6 2.2 8.6C3 9.8 4.6 10.6 6.2 9.6C4.2 5 4.6 0 0 -0.5Z'), petal) + path(s('M-1 0.6C-3.6 1.4 -3.2 5.2 -4.2 8.2C-2.6 6.6 -1.4 3.6 -1 0.6Z'), lit);
}
function bluebell(r) {
  const colours = pick(r, BELL);
  const side = r() < 0.5 ? 1 : -1;
  const high = between(r, 50, 57);
  const reach = side * between(r, 20, 24);
  // Up, and over to one side under the weight of its flowers.
  const stem = [[side * -4, 3], [side * -9, -high * 0.8], [side * -2, -high * 1.42], [reach, -high * 0.8]];
  const bells = [0.4, 0.57, 0.73, 0.87, 1].map((t, i) => {
    const p = along(stem, t);
    const size = 1.16 - i * 0.1;
    const hang = i % 2 ? 4.5 : 1.5;
    const x = p.x + (i === 0 ? side * -3.5 : side * 0.8);
    return line(`M${n(p.x)} ${n(p.y)}L${n(x)} ${n(p.y + hang)}`, 'var(--stem)', 1.5) + bloom(x, p.y + hang, bell(colours, size), side * (i === 0 ? 16 : 3 - i * 3));
  });
  const root = side * -4;
  return (
    leaf(root, 3, side * -32, between(r, 25, 30), 5.5, { bend: side * -7 }) +
    leaf(root, 3, side * 44, between(r, 25, 30), 5.5, { bend: side * 7 }) +
    line(curve(stem), 'var(--stem)', 2.6) +
    bells.join('') +
    leaf(root, 3, side * 12, between(r, 18, 23), 5, { bend: side * 4 })
  );
}

const CAP = [['#a8566a', '#8b4257', '#c67a8b'], ['#94618f', '#774a74', '#b585b0'], ['#b06a50', '#92523b', '#cc8d74'], ['#8a6a8f', '#6d5073', '#ab8db0']];
function toadstool([cap, under, lit], high, size) {
  const s = (d) => d.replace(/-?\d+(\.\d+)?/g, (x) => n(x * size));
  const stem = `M${n(-4.4 * size)} 3C${n(-3.4 * size)} ${n(-high * 0.4)} ${n(-3.6 * size)} ${n(-high * 0.7)} ${n(-3 * size)} ${n(-high)}L${n(3 * size)} ${n(-high)}C${n(3.6 * size)} ${n(-high * 0.7)} ${n(3.4 * size)} ${n(-high * 0.4)} ${n(4.4 * size)} 3Z`;
  const shade = `M${n(1 * size)} 3C${n(1.4 * size)} ${n(-high * 0.4)} ${n(1 * size)} ${n(-high * 0.7)} ${n(0.6 * size)} ${n(-high)}L${n(3 * size)} ${n(-high)}C${n(3.6 * size)} ${n(-high * 0.7)} ${n(3.4 * size)} ${n(-high * 0.4)} ${n(4.4 * size)} 3Z`;
  return (
    path(stem, '#f3e8d8') +
    path(shade, '#dccbb5') +
    bloom(
      0,
      -high,
      path(s('M-14.6 -1C-10 4.4 10 4.4 14.6 -1Z'), under) +
        path(s('M-15.5 -0.4C-16 -12.5 -8 -19.5 0 -19.5C8 -19.5 16 -12.5 15.5 -0.4C10 2.4 -10 2.4 -15.5 -0.4Z'), cap) +
        path(s('M-13.2 -4C-12.6 -11.6 -7.4 -16.4 -2 -17.4C-7.4 -13.6 -9.6 -9.4 -10.2 -3.4C-11.4 -2.6 -12.8 -2.8 -13.2 -4Z'), lit) +
        `<g fill="#fbf1e2" fill-opacity=".9"><ellipse cx="${n(-3.4 * size)}" cy="${n(-11.6 * size)}" rx="${n(3 * size)}" ry="${n(2.4 * size)}"/><ellipse cx="${n(5.6 * size)}" cy="${n(-13 * size)}" rx="${n(2 * size)}" ry="${n(1.6 * size)}"/><ellipse cx="${n(8.8 * size)}" cy="${n(-5.6 * size)}" rx="${n(2.4 * size)}" ry="${n(2 * size)}"/><ellipse cx="${n(1.4 * size)}" cy="${n(-4.6 * size)}" rx="${n(1.7 * size)}" ry="${n(1.4 * size)}"/></g>`,
    )
  );
}
function mushrooms(r) {
  const colours = pick(r, CAP);
  const side = r() < 0.5 ? 1 : -1;
  const at = (x, y, turn, inner) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)})">${inner}</g>`;
  return (
    at(side * -11, 0.5, side * -9, toadstool(colours, between(r, 11, 14), 0.6)) +
    leaf(side * 3, 3, side * 48, between(r, 13, 16), 4.6, { bend: side * 3 }) +
    at(side * 2.5, 0, side * between(r, 1, 4), toadstool(colours, between(r, 18, 22), 1)) +
    (r() < 0.6 ? at(side * 14, 1.5, side * 10, toadstool(colours, between(r, 6, 8), 0.44)) : '') +
    leaf(side * -3, 3.4, side * -40, between(r, 9, 12), 4)
  );
}

export const PLANTS = { sunflower, tulip, daisies, bluebell, mushrooms };

/** The plant of one day as SVG: `kind` is one of PLANTS, `seed` a text. */
export const plant = (kind, seed) => PLANTS[kind](random(`${kind} ${seed}`));
/** The box its picture needs (viewBox), with room for what sways. */
export const BOX = { x: -36, y: -84, width: 72, height: 90 };
/** How high each of them is, about: for pictures that should fill their place. */
export const HEIGHT = { sunflower: 74, tulip: 66, daisies: 48, bluebell: 58, mushrooms: 42 };
