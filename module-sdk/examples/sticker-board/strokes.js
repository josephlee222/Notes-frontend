// Lines drawn by hand. What a finger or a pen does is a few hundred points; here it becomes a handful of smooth curves, a tenth
// of the size, written as a short text:
//
//   a stroke is [pen, colour, width, line]     line: where it starts, then for each curve its two handles and its end, each from the
//                                              point before, in halves of a step, as numbers of base 32 (see pack())
//
// The curves are found the way of Philip J. Schneider, "An Algorithm for Automatically Fitting Digitized Curves", Graphics Gems,
// 1990: try one curve for all points, and where it is too far off, split there.

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const times = (a, n) => ({ x: a.x * n, y: a.y * n });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const length = (a) => Math.hypot(a.x, a.y);
const unit = (a) => {
  const n = length(a);
  return n ? times(a, 1 / n) : { x: 0, y: 0 };
};

/** The point at t (0 to 1) of a curve [start, handle, handle, end]. */
export function at([a, b, c, d], t) {
  const s = 1 - t;
  const [p, q, r, w] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return { x: a.x * p + b.x * q + c.x * r + d.x * w, y: a.y * p + b.y * q + c.y * r + d.y * w };
}
const slope = ([a, b, c, d], t) => add(add(times(sub(b, a), 3 * (1 - t) * (1 - t)), times(sub(c, b), 6 * (1 - t) * t)), times(sub(d, c), 3 * t * t));
const bend = ([a, b, c, d], t) => add(times(add(sub(c, times(b, 2)), a), 6 * (1 - t)), times(add(sub(d, times(c, 2)), b), 6 * t));

/** Smooth curves through these points, none of them further than `off` from a point. */
export function curves(points, off) {
  const list = points.filter((p, i) => !i || p.x !== points[i - 1].x || p.y !== points[i - 1].y);
  if (list.length < 2) return [];
  const end = list.length - 1;
  // (The direction at an end is taken a few points in: the first ones of a finger say little.)
  const few = Math.min(end, 2);
  return through(list, 0, end, unit(sub(list[few], list[0])), unit(sub(list[end - few], list[end])), off);
}

function through(p, first, last, out, back, off) {
  if (last - first === 1) {
    const third = length(sub(p[last], p[first])) / 3;
    return [[p[first], add(p[first], times(out, third)), add(p[last], times(back, third)), p[last]]];
  }
  // How far along each point is, by the way that was gone.
  let u = [0];
  for (let i = first + 1; i <= last; i++) u.push(u.at(-1) + length(sub(p[i], p[i - 1])));
  u = u.map((n) => n / u.at(-1));
  let split = 0;
  for (let round = 0; round < 5; round++) {
    const curve = one(p, first, last, u, out, back);
    let worst = 0;
    split = Math.floor((first + last) / 2);
    for (let i = first + 1; i < last; i++) {
      const d = length(sub(at(curve, u[i - first]), p[i]));
      if (d > worst) [worst, split] = [d, i];
    }
    if (worst < off) return [curve];
    if (worst > off * 5) break;
    u = u.map((t, i) => closer(curve, p[first + i], t));
  }
  const middle = unit(sub(p[split - 1], p[split + 1]));
  const across = middle.x || middle.y ? middle : unit(sub(p[split - 1], p[split]));
  return [...through(p, first, split, out, across, off), ...through(p, split, last, times(across, -1), back, off)];
}

/** The one curve that is nearest to the points, with these directions at its ends (least squares). */
function one(p, first, last, u, out, back) {
  let [c00, c01, c11, x0, x1] = [0, 0, 0, 0, 0];
  for (let i = 0; i < u.length; i++) {
    const [t, s] = [u[i], 1 - u[i]];
    const a = times(out, 3 * t * s * s);
    const b = times(back, 3 * t * t * s);
    const rest = sub(p[first + i], at([p[first], p[first], p[last], p[last]], t));
    c00 += dot(a, a);
    c01 += dot(a, b);
    c11 += dot(b, b);
    x0 += dot(a, rest);
    x1 += dot(b, rest);
  }
  const det = c00 * c11 - c01 * c01;
  let left = det ? (x0 * c11 - x1 * c01) / det : 0;
  let right = det ? (c00 * x1 - c01 * x0) / det : 0;
  const far = length(sub(p[last], p[first]));
  if (!(left > far * 1e-6) || !(right > far * 1e-6) || left > far * 4 || right > far * 4) left = right = far / 3;
  return [p[first], add(p[first], times(out, left)), add(p[last], times(back, right)), p[last]];
}
/** Newton's method: a t whose point on the curve is nearer to p. */
function closer(curve, p, t) {
  const d = sub(at(curve, t), p);
  const v = slope(curve, t);
  const down = dot(v, v) + dot(d, bend(curve, t));
  return down ? Math.min(1, Math.max(0, t - dot(d, v) / down)) : t;
}

// ---- As a text -------------------------------------------------------------------------------------------------------

const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const STEP = 0.5;

/** Whole numbers as text: five bits a letter, the lowest first, a sixth when more follow; the sign is the lowest bit. */
export function pack(numbers) {
  let out = '';
  for (const n of numbers) {
    let rest = n < 0 ? -n * 2 - 1 : n * 2;
    do {
      const five = rest % 32;
      rest = Math.floor(rest / 32);
      out += SIGNS[five + (rest ? 32 : 0)];
    } while (rest);
  }
  return out;
}
export function unpack(text) {
  const out = [];
  let [n, place] = [0, 1];
  for (const c of text) {
    const v = SIGNS.indexOf(c);
    if (v < 0) return [];
    n += (v % 32) * place;
    place *= 32;
    if (v > 31) continue;
    out.push(n % 2 ? -(n + 1) / 2 : n / 2);
    [n, place] = [0, 1];
  }
  return out;
}

/** Points as a line's text. A single point is a dot. */
export function write(points, off = 0.8) {
  const start = points[0];
  const numbers = [];
  let [x, y] = [0, 0];
  const put = (p) => {
    const [nx, ny] = [Math.round(p.x / STEP), Math.round(p.y / STEP)];
    numbers.push(nx - x, ny - y);
    [x, y] = [nx, ny];
  };
  put(start);
  for (const [, a, b, end] of curves(points, off)) [a, b, end].forEach(put);
  return pack(numbers);
}
/** The curves of a line's text: { start, curves: [[start, handle, handle, end]] }, or null when it isn't one. */
export function read(line) {
  const numbers = typeof line === 'string' ? unpack(line) : [];
  if (numbers.length < 2 || (numbers.length - 2) % 6) return null;
  let [x, y] = [0, 0];
  const points = [];
  for (let i = 0; i < numbers.length; i += 2) {
    x += numbers[i];
    y += numbers[i + 1];
    points.push({ x: x * STEP, y: y * STEP });
  }
  const out = [];
  for (let i = 3; i < points.length; i += 3) out.push(points.slice(i - 3, i + 1));
  return { start: points[0], curves: out };
}
/** The same line after `move(point)`. */
export function moved(line, move) {
  const was = read(line);
  if (!was) return line;
  const numbers = [];
  let [x, y] = [0, 0];
  for (const p of [was.start, ...was.curves.flatMap((c) => c.slice(1))]) {
    const to = move(p);
    const [nx, ny] = [Math.round(to.x / STEP), Math.round(to.y / STEP)];
    numbers.push(nx - x, ny - y);
    [x, y] = [nx, ny];
  }
  return pack(numbers);
}

const short = (n) => String(Math.round(n * 10) / 10);
/** As the `d` of an SVG path. */
export function pathOf(line) {
  const what = read(line);
  if (!what) return '';
  const p = (q) => `${short(q.x)} ${short(q.y)}`;
  // (A line of no length with round ends is a dot, but Safari draws nothing for a length of exactly 0.)
  return `M${p(what.start)}${what.curves.length ? what.curves.map((c) => `C${p(c[1])} ${p(c[2])} ${p(c[3])}`).join('') : 'l.01 0'}`;
}
/** Points along the line, close enough together to tell what is near it. */
export function along(line) {
  const what = read(line);
  if (!what) return [];
  const out = [what.start];
  for (const c of what.curves) {
    const n = Math.min(24, Math.max(2, Math.ceil((length(sub(c[1], c[0])) + length(sub(c[2], c[1])) + length(sub(c[3], c[2]))) / 6)));
    for (let i = 1; i <= n; i++) out.push(at(c, i / n));
  }
  return out;
}
/** How far a point is from the line. */
export function distance(points, p) {
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)];
    const v = sub(points[i], a);
    const n = dot(v, v);
    const t = n ? Math.min(1, Math.max(0, dot(sub(p, a), v) / n)) : 0;
    best = Math.min(best, length(sub(p, add(a, times(v, t)))));
  }
  return best;
}

// ---- A drawing of several lines ----------------------------------------------------------------------------------------

/** Strokes on the board as one thing with its middle in the middle of them: { x, y, turn, size, w, h, strokes }. */
export function doodleOf(strokes) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [, , width, line] of strokes) {
    for (const p of along(line)) {
      left = Math.min(left, p.x - width / 2);
      right = Math.max(right, p.x + width / 2);
      top = Math.min(top, p.y - width / 2);
      bottom = Math.max(bottom, p.y + width / 2);
    }
  }
  if (!(right >= left)) return null;
  // (On whole steps, so that taking a drawing apart and putting it together again changes nothing.)
  const x = Math.round((left + right) / 2);
  const y = Math.round((top + bottom) / 2);
  const w = Math.ceil(Math.max(right - x, x - left) * 2 + 2);
  const h = Math.ceil(Math.max(bottom - y, y - top) * 2 + 2);
  return { x, y, turn: 0, size: 1, w, h, strokes: strokes.map(([pen, colour, width, line]) => [pen, colour, width, moved(line, (p) => ({ x: p.x - x, y: p.y - y }))]) };
}
/** The strokes of a drawing where they are on the board, to draw on. onBoard(point): from the drawing's own middle to the board. */
export function strokesOf(item, onBoard) {
  return item.strokes.map(([pen, colour, width, line]) => [pen, colour, Math.round(width * item.size * 10) / 10, moved(line, onBoard)]);
}
