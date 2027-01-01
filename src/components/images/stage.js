import { canAnimate } from '../../motion';
import { between, give, giveZoom, kept, maxZoom, pulled, room, tapZoom, turn, wheeled, zoomAt } from './geometry';

export const GAP = 24; // px between two pictures
const SLOP = 8; // px a finger may move and still tap
const TWICE = 280; // ms: a second tap within this makes it a double tap
const FIRST = 500; // ms: until then a press is the second of a double click that opened it, and leaves it as it is
const HOLD = 500; // ms: a longer press is the browser's (its menu to save the picture)
const RECENT = 80; // ms of movement that say how fast a finger was when it let go
const ZOOMED = 1.01;
const WHOLE = { x: 0, y: 0, k: 1 };

const slowing = (p) => 1 - (1 - p) ** 3; // starts three times as fast as it is on average
const landing = (p) => 1 - (1 - p) ** 4;

/**
 * Moves the pictures of the viewer: fingers, mouse, wheel and keys in, transforms out, without React in between.
 *
 *   el      where the gestures are, the whole screen, but for what is in a [data-bar]. It gets --dark (0 to 1: how dark it
 *           is around the picture), data-zoomed and data-moving.
 *   track   holds the pictures side by side, picture i at i * (width + GAP). Each has a [data-box], which is moved.
 *   at      the picture it begins with
 *   page()  how things are: { count, fit(i) } (see geometry.js), and whom to tell:
 *           onTurn(i) another picture comes, onRest(i, k) it stands still, onTap(beside) and onClose()
 */
export function stageOf(el, track, at, page) {
  const now = { ...WHOLE, track: 0, dark: 0, round: 0 };
  let goal = now; // where it is moving to
  let frame = 0;
  let [W, H] = [innerWidth, innerHeight];
  let opened = Infinity; // when
  let gone = false;

  const fit = () => page().fit(at) || { w: W, h: H, s: 1 };
  let was = fit(); // the size the picture had
  const max = () => maxZoom(fit(), devicePixelRatio);
  const home = (i = at) => -i * (W + GAP);
  const point = (e) => ({ x: e.clientX - W / 2, y: e.clientY - H / 2 });
  const boxOf = (i) => track.querySelector(`[data-i="${i}"] [data-box]`);
  // The nearest view in which it can stand still.
  const inside = (view) => ({ ...kept(view, fit(), W, H), track: home(), dark: 1, round: 0 });

  const draw = () => {
    el.toggleAttribute('data-moving', true);
    el.toggleAttribute('data-zoomed', now.k > ZOOMED);
    el.style.setProperty('--dark', now.dark);
    track.style.transform = `translate3d(${now.track}px, 0, 0)`;
    const box = boxOf(at);
    if (!box) return;
    box.style.transform = `translate3d(${now.x}px, ${now.y}px, 0) scale(${now.k})`;
    box.style.borderRadius = now.round ? `${now.round / now.k}px` : '';
  };
  const rest = () => {
    el.removeAttribute('data-moving');
    for (const box of track.querySelectorAll('[data-box]')) if (box !== boxOf(at)) box.style.transform = box.style.borderRadius = '';
    page().onRest(at, now.k);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    goal = now;
  };
  // At once, under a finger.
  const put = (view) => {
    stop();
    Object.assign(now, view);
    draw();
  };
  const move = (to, ms = 260, ease = slowing, done = rest) => {
    stop();
    if (!canAnimate()) ms = 0;
    const from = { ...now };
    let past = 0;
    let last;
    goal = { ...now, ...to };
    const step = (time) => {
      // (Where the browser was busy it goes on from what was seen last: after Back in a note, Chrome draws nothing for 0.4 s.)
      past += last == null ? 16 : between(0, time - last, 50);
      last = time;
      const p = ms ? Math.min(1, past / ms) : 1;
      for (const key in to) now[key] = from[key] + (to[key] - from[key]) * ease(p);
      draw();
      if (p < 1) return void (frame = requestAnimationFrame(step));
      stop();
      done();
    };
    if (ms) frame = requestAnimationFrame(step);
    else step(0);
  };
  const settle = (view = now) => move(inside(view));

  const go = (by, v = 0) => {
    if (gone) return;
    if (!by || by + at < 0 || by + at >= page().count) return settle(now.k > ZOOMED ? now : WHOLE);
    stop();
    at += by;
    was = fit();
    Object.assign(now, WHOLE, { round: 0 });
    const left = home() - now.track;
    now.track = home() - between(-W - GAP, left, W + GAP); // (many at once: only the last of them is seen coming)
    page().onTurn(at);
    // It goes on as fast as the finger was.
    move({ track: home(), dark: 1 }, v ? between(180, (3 * Math.abs(left)) / Math.abs(v), 380) : 320);
  };
  const zoomTo = (k, p = WHOLE, ms) => {
    if (gone) return;
    k = between(1, k, max());
    move(inside(zoomAt(goal, k, p)), ms);
  };

  // ---- Fingers and the mouse ----

  const down = new Map(); // pointer -> where it is
  let from = null; // { view, points, mode, time, beside, caught, pinched }: how a gesture began, and what it was
  let path = []; // where the finger was in the last moments
  let tapped = null;
  let single = 0; // timer: a tap that may still become a double one

  const middle = ([a, b]) => (b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a);
  const apart = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const begin = (mode, points = [...down.values()]) => {
    path = [];
    from = { ...from, view: { ...now }, points, mode };
  };

  const onDown = (e) => {
    if (gone || e.button || down.size === 2 || e.target.closest('[data-bar]')) return;
    const caught = !!frame && !down.size; // it only stops what was gliding
    el.setPointerCapture(e.pointerId);
    down.set(e.pointerId, point(e));
    if (down.size === 1) from = { time: e.timeStamp, beside: !e.target.closest('[data-box]'), mouse: e.pointerType === 'mouse', caught };
    else from.pinched = true;
    stop();
    begin(down.size === 2 ? 'pinch' : null);
  };

  const modeFor = ({ x, y }) => {
    const { view, mouse } = from;
    const wide = Math.abs(x) > Math.abs(y);
    if (view.k > ZOOMED) {
      // On to the next picture only from the edge, or each look at the end of a line would turn the page.
      const end = room(fit(), view.k, W, H).x;
      return wide && !mouse && page().count > 1 && (x < 0 ? view.x <= 1 - end : view.x >= end - 1) ? 'swipe' : 'pan';
    }
    return mouse ? 'none' : wide ? 'swipe' : 'pull';
  };

  const onMove = (e) => {
    if (!down.has(e.pointerId) || gone) return;
    down.set(e.pointerId, point(e));
    const points = [...down.values()];
    const { view } = from;
    const p = middle(from.points);
    const q = middle(points);
    const d = { x: q.x - p.x, y: q.y - p.y };
    path = [...path.filter(({ t }) => e.timeStamp - t < RECENT), { ...q, t: e.timeStamp }];
    if (!from.mode) {
      const far = Math.hypot(d.x, d.y);
      if (far < SLOP) return;
      return begin(modeFor(d), [{ x: p.x + (d.x * SLOP) / far, y: p.y + (d.y * SLOP) / far }]); // (or it would jump by that much)
    }
    if (from.mode === 'pinch') {
      const k = giveZoom((view.k * apart(points)) / apart(from.points), max());
      put({ ...zoomAt(view, k, p, q), dark: k < 1 && view.k <= ZOOMED ? k : 1 });
    } else if (from.mode === 'pan') put(pulled({ k: view.k, x: view.x + d.x, y: view.y + d.y }, fit(), W, H));
    else if (from.mode === 'swipe') {
      const to = view.track + d.x;
      const last = between(home(page().count - 1), to, home(0));
      put({ track: last + give(to - last, W) });
    } else if (from.mode === 'pull') {
      // Down: it comes along, a little smaller, and what is behind it shows. Up: it only gives.
      const part = between(0, d.y / H, 1);
      const to = zoomAt(view, 1 - part * 0.4, p, q);
      put(d.y > 0 ? { ...to, dark: 1 - between(0, part / 0.6, 1) } : { ...view, y: view.y + give(d.y, H) });
    }
  };

  const onUp = (e) => {
    if (!down.delete(e.pointerId) || gone) return;
    const { mode, view, points } = from;
    if (down.size) return begin(now.k > ZOOMED ? 'pan' : 'none'); // the other finger stays
    const cancelled = e.type === 'pointercancel';
    const [a, b] = [path[0], path.at(-1) || points[0]];
    const ms = e.timeStamp - b.t < RECENT ? b.t - a.t : 0;
    const v = ms && !cancelled ? { x: (b.x - a.x) / ms, y: (b.y - a.y) / ms } : { x: 0, y: 0 };
    if (mode === 'swipe') go(turn(now.track - view.track, v.x, W), v.x);
    else if (mode === 'pull') {
      const far = b.y - points[0].y;
      if (!cancelled && far > 0 && v.y > -0.1 && (far > H * 0.15 || v.y > 0.5)) page().onClose();
      else settle(WHOLE);
    } else if (mode === 'pan' && now.k <= max()) {
      // It glides on, as fast as the finger was at first, and comes to rest.
      const glide = 500;
      move(inside({ ...now, x: now.x + (v.x * glide) / 3, y: now.y + (v.y * glide) / 3 }), v.x || v.y ? glide : 260);
    } else if (mode || cancelled || e.timeStamp - from.time > HOLD) letGo(b, cancelled);
    else tap(e);
  };
  // Of a zoom: back to within its ends. Made much smaller, the picture goes back to its place.
  const letGo = (p, cancelled) => {
    if (from.pinched && now.k < 0.8 && now.dark < 1 && !cancelled) return page().onClose();
    settle(now.k <= ZOOMED ? WHOLE : zoomAt(now, Math.min(now.k, max()), p));
  };

  const tap = (e) => {
    const p = point(e);
    clearTimeout(single);
    if (tapped && e.timeStamp - tapped.t < TWICE && Math.hypot(p.x - tapped.x, p.y - tapped.y) < 40) {
      tapped = null;
      zoomTo(now.k > ZOOMED ? 1 : tapZoom(fit(), W, H, max()), p, 300);
      return;
    }
    const first = !(e.timeStamp - opened > FIRST);
    if (from.mouse && from.beside && !first) return page().onClose();
    tapped = { ...p, t: e.timeStamp };
    if (from.caught || first) return letGo(p);
    single = setTimeout(() => page().onTap(), TWICE);
  };

  // ---- The wheel, and a trackpad ----

  let pushed = 0; // how far a trackpad has swiped sideways, until it is quiet again
  let quiet = 0;
  const onWheel = (e) => {
    e.preventDefault();
    if (gone || down.size) return;
    const [dx, dy] = [e.deltaX, e.deltaY].map((d) => (e.deltaMode ? d * 16 : d));
    if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy)) {
      if (goal.k > ZOOMED) return move(inside({ ...goal, x: goal.x - dx }), 100);
      clearTimeout(quiet);
      quiet = setTimeout(() => (pushed = 0), 150);
      if (Math.abs(pushed) < 60 && Math.abs((pushed += dx)) >= 60) go(Math.sign(pushed));
      return;
    }
    zoomTo(goal.k * wheeled(dy, e.ctrlKey), point(e), 120);
  };
  // Safari's own events for that pinch. (On an iPhone they come beside the pointers', which have it already.)
  const onPinch = (e) => {
    e.preventDefault();
    if (gone || down.size) return;
    if (e.type === 'gesturestart') {
      stop();
      from = { view: { ...now }, points: [point(e)] };
    } else if (e.type === 'gesturechange') put(inside(zoomAt(from.view, between(1, from.view.k * e.scale, max()), from.points[0], point(e))));
    else settle();
  };

  const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp, wheel: onWheel, gesturestart: onPinch, gesturechange: onPinch, gestureend: onPinch };
  for (const type in listeners) el.addEventListener(type, listeners[type], { passive: false });

  /** The view in which the picture lies over a place on the page. */
  const over = (r) => ({ x: r.left + r.width / 2 - W / 2, y: r.top + r.height / 2 - H / 2, k: r.width / fit().w, round: r.round });
  const fade = (frames, duration = 150) => el.animate(frames, { duration, fill: 'forwards' }).finished;

  now.track = home();
  el.style.opacity = 0; // until it enters
  return {
    go,
    /** zoom(1.5), zoom(1 / 1.5), and zoom(0): all of it. */
    zoom: (by) => zoomTo(goal.k * by),
    /** An arrow key: along the picture while there is more of it that way (true), or not. */
    look(x, y) {
      const to = inside({ ...goal, x: goal.x - (x * W) / 3, y: goal.y - (y * H) / 3 });
      if (goal.k <= ZOOMED || (x && Math.abs(to.x - goal.x) < 1)) return false;
      move(to);
      return true;
    },
    /** From its place on the page (or, without one, as it is). */
    enter(place) {
      el.style.opacity = '';
      opened = performance.now();
      if (place && canAnimate()) {
        put({ ...over(place), dark: 0 });
        return move({ ...WHOLE, dark: 1, round: 0 }, 340, landing);
      }
      put({ dark: 1 });
      fade([{ opacity: 0 }, { opacity: 1 }]);
      rest();
    },
    /** Back there. arrived() before it goes from the screen: the picture on the page takes its place. */
    leave(place, arrived, done) {
      gone = true;
      clearTimeout(single);
      const end = (ms) => {
        arrived();
        fade([{ opacity: 0 }], ms).then(done, done);
      };
      if (place && canAnimate()) return move({ ...over(place), track: home(), dark: 0 }, 280, landing, () => end(100));
      stop();
      end();
    },
    /** The screen has another size, or it shows now how large the picture is: it goes on from where it is seen. */
    resize(width, height) {
      const to = fit();
      if (gone || (W === width && H === height && was.w === to.w && was.h === to.h)) return;
      const scale = was.w / to.w;
      // (Fingers that were down begin anew: they lie elsewhere on it now.)
      if (W !== width || H !== height) down.clear();
      const { x, y, k, dark, round } = goal;
      const seen = { x: now.x + (W - width) / 2, y: now.y + (H - height) / 2, k: now.k * scale };
      const turned = !frame && W !== width;
      was = to;
      [W, H] = [width, height];
      const end = { ...(k <= ZOOMED ? WHOLE : inside({ x, y, k: between(1, k * scale, max()) })), track: home(), dark, round };
      put({ ...(turned ? end : seen), track: home() });
      if (turned) rest(); // (the browser has a movement of its own for that)
      else move(end);
    },
    stop() {
      gone = true;
      stop();
      clearTimeout(single);
      clearTimeout(quiet);
      for (const type in listeners) el.removeEventListener(type, listeners[type]);
    },
  };
}
