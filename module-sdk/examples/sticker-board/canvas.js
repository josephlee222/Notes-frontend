// The board on the screen: a world of things under a view of it (geometry.js). Things are elements of their natural size, put in
// place with a transform, so that moving, turning and zooming never lays anything out again.
import { animate, el, reduced } from 'notes-kit';
import { apart, around, boundsOf, clamp, fit, held, toBoard, toScreen, turned, zoomed } from './geometry.js';
import { kindOf } from './kinds.js';
import { doubled } from './papers.js';
import { nodesOf } from './parts.js';

const EASE = (t) => 1 - (1 - t) ** 3;
const placeOf = (item, { w, h }) => `translate(${item.x - w / 2}px, ${item.y - h / 2}px) rotate(${item.turn}deg) scale(${item.size})`;

/**
 * board(): the open board (board.js). label, keys: what a screen reader calls it, and the id of what it says about the keys.
 * onView(): the view changed. onSize(): the screen has another size.
 */
export function createCanvas({ board, label, keys, onView, onSize }) {
  const paper = el('div', { class: 'paper' });
  const world = el('div', { class: 'world', role: 'group', 'aria-label': label, 'aria-describedby': keys });
  const node = el('div', { class: 'canvas' }, paper, world);
  const things = new Map(); // id -> { node, inner, item, box, look }
  let view = { x: 0, y: 0, zoom: 1 };
  let screen = { width: 0, height: 0 };
  let sheet = null;
  let going = 0; // the frame of a view that is on its way
  let goal = null; // where it takes the view
  let resting = 0;
  let edges = null; // around all things, or null when it has to be worked out again

  const canvas = {
    node,
    get view() {
      return view;
    },
    /** Where a calm move ends, or the view when nothing moves. */
    get heading() {
      return going ? goal : view;
    },
    get screen() {
      return screen;
    },
    /** What the person sees of the thing now, also while it is being moved. */
    shown: (id) => things.get(id)?.item || null,
    boxOf: (item) => kindOf(item)?.box(item),
    nodeOf: (id) => things.get(id)?.node || null,
    /** The box around all things on the board, or null when there are none. */
    get bounds() {
      if (edges === null && things.size) edges = around([...things.values()].map((it) => boundsOf(it.item, it.box)));
      return edges;
    },
    toBoard: (p) => toBoard(view, screen, p),
    toScreen: (p) => toScreen(view, screen, p),
    /** A point of the screen as seen from the middle of a thing, in its own steps. */
    within(item, p) {
      const at = toBoard(view, screen, p);
      const q = turned({ x: at.x - item.x, y: at.y - item.y }, -item.turn);
      return { x: ((item.flip ? -1 : 1) * q.x) / item.size, y: q.y / item.size };
    },
    /** The topmost thing at a point of the screen, or null. near: how far beside one still counts, in pixels. */
    at(p, near = 0) {
      const order = [...things].sort(([a, x], [b, y]) => (y.item.z || 0) - (x.item.z || 0) || (a < b ? 1 : -1));
      for (const far of near ? [0, near] : [0]) {
        for (const [id] of order) if (canvas.touches(id, p, far)) return id;
      }
      return null;
    },
    touches(id, p, near = 0) {
      const item = canvas.shown(id);
      return !!item && kindOf(item).hit(item, canvas.within(item, p), near / view.zoom / item.size);
    },

    // ---- The view ----

    /** Look somewhere else. `calm`: get there smoothly. free: also to where there is nothing. */
    look(next, { calm = false } = {}) {
      cancelAnimationFrame(going);
      going = 0;
      const to = held(next, screen, canvas.bounds);
      if (!calm || reduced()) return set(to);
      goal = to;
      const from = view;
      const begun = performance.now();
      const long = 380;
      // (The zoom goes by how many times closer, and the place with it, so that it looks like one movement.)
      const by = to.zoom / from.zoom;
      const step = (now) => {
        const t = EASE(clamp((now - begun) / long, 0, 1));
        const zoom = from.zoom * by ** t;
        const s = Math.abs(by - 1) < 0.001 ? t : (1 - 1 / by ** t) / (1 - 1 / by);
        set({ x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, zoom });
        going = t < 1 ? requestAnimationFrame(step) : 0;
      };
      going = requestAnimationFrame(step);
    },
    /** The view moves by so many pixels, or comes closer around a point of the screen. */
    pan: (dx, dy) => canvas.look({ ...view, x: view.x - dx / view.zoom, y: view.y - dy / view.zoom }),
    zoom: (at, by, how) => canvas.look(zoomed(view, screen, at, by), how),
    get moving() {
      return going > 0;
    },
    /** Where everything can be seen. room: what covers the screen on each side. */
    all: (room) => fit(canvas.bounds, screen, room, 1),
    /** Whether everything is in sight. */
    get whole() {
      const b = canvas.bounds;
      if (!b) return true;
      const [a, z] = [canvas.toScreen({ x: b.left, y: b.top }), canvas.toScreen({ x: b.right, y: b.bottom })];
      return a.x > -20 && a.y > -20 && z.x < screen.width + 20 && z.y < screen.height + 20;
    },
    measure() {
      const { clientWidth: width, clientHeight: height } = node;
      if (!width || !height || (width === screen.width && height === screen.height)) return;
      screen = { width, height };
      set(view);
      onSize();
    },
    /** Nothing on it can be reached: someone draws. */
    set idle(on) {
      world.inert = on;
    },

    // ---- The things ----

    setPaper(next) {
      sheet = next;
      paper.style.backgroundImage = next.tile ? `url("${next.tile}")` : 'none';
      layPaper();
    },
    /** Show another board, or this one from the start. */
    open() {
      for (const it of things.values()) it.node.remove();
      things.clear();
      edges = null;
      for (const [id, item] of board().items) put(id, item);
    },
    /** These things of the board came, went or changed. */
    update(ids, { quick = false } = {}) {
      for (const id of ids) {
        const item = board().get(id);
        if (item && kindOf(item)) {
          const was = things.get(id);
          const before = was && getComputedStyle(was.node).transform;
          const it = put(id, item);
          if (quick) continue;
          if (!was) arrive(it);
          else if (before !== getComputedStyle(it.node).transform) animate(it.node, [{ transform: before }, { transform: it.node.style.transform }], { duration: 260 });
        } else if (things.has(id)) leave(id);
      }
    },
    /** Show a thing as it isn't yet, while it is being moved or rubbed out (null). */
    preview(id, item) {
      const it = item ? put(id, item) : things.get(id);
      if (it) it.node.style.visibility = item ? '' : 'hidden';
    },
    /** Draw the things of this kind once more: something about them all is different now. */
    again(kind) {
      for (const [id, it] of things) {
        if (it.item.kind !== kind) continue;
        it.look = '';
        put(id, it.item);
      }
    },
    /** A little welcome for the things of a board that was just opened. */
    greet() {
      const inSight = [...things.values()].filter((it) => {
        const p = canvas.toScreen(it.item);
        return p.x > -100 && p.y > -100 && p.x < screen.width + 100 && p.y < screen.height + 100;
      });
      if (inSight.length > 80) return;
      const each = Math.min(24, 420 / inSight.length);
      inSight.sort((a, b) => (a.item.z || 0) - (b.item.z || 0)).forEach((it, i) => animate(it.inner, [{ opacity: 0, transform: 'scale(0.86)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * each, fill: 'backwards' }));
    },
    /** It was put down: it gives a little, like something that sticks. */
    stick: (id) => things.has(id) && animate(things.get(id).inner, [{ transform: 'scale(1.06)' }, { transform: 'scale(0.965)', offset: 0.45 }, { transform: 'none' }], { duration: 260 }),
  };

  function put(id, item) {
    const kind = kindOf(item);
    let it = things.get(id);
    if (!kind) return null;
    const look = JSON.stringify(apart(item));
    if (!it) {
      const inner = el('span', { class: 'inner' });
      it = { node: el('button', { type: 'button', class: 'thing', tabIndex: 0 }, inner), inner };
      it.node.dataset.id = id;
      things.set(id, it);
      world.append(it.node);
    }
    const older = it.item;
    it.item = item;
    edges = null;
    // (What it looks like is only drawn again when that changed; a photo that got its address keeps the picture it shows.)
    if (it.look !== look) {
      it.look = look;
      it.box = kind.box(item);
      it.node.style.width = `${it.box.w}px`;
      it.node.style.height = `${it.box.h}px`;
      it.node.dataset.kind = item.kind;
      it.node.classList.toggle('waits', !!item.waits);
      it.node.setAttribute('aria-label', kind.name(item));
      it.inner.classList.toggle('flipped', !!item.flip);
      draw(it, kind, older);
    }
    it.node.style.transform = placeOf(item, it.box);
    it.node.style.zIndex = item.z || 0;
    return it;
  }
  function draw(it, kind, older) {
    const nodes = nodesOf(kind.parts(it.item), it.box);
    const picture = nodes.find((n) => n.className === 'picture');
    const before = it.inner.querySelector('.picture');
    it.inner.replaceChildren(...nodes);
    if (!picture) return;
    it.node.classList.remove('missing');
    picture.addEventListener('load', () => it.node.classList.remove('missing'));
    picture.addEventListener('error', () => picture.isConnected && it.node.classList.add('missing'));
    // The same photo, now from the server or in another frame: what can be seen stays until the new one is there.
    if (before?.complete && before.naturalWidth && older?.w === it.item.w && !(picture.complete && picture.naturalWidth)) {
      before.style.cssText = picture.style.cssText;
      picture.before(before);
      const done = () => before.remove();
      picture.decode().then(done, done);
    }
  }
  function arrive(it) {
    animate(it.inner, [{ opacity: 0, transform: 'scale(0.4) rotate(-10deg)' }, { opacity: 1, transform: 'scale(1.1) rotate(2deg)', offset: 0.6 }, { transform: 'none' }], { duration: 340 });
  }
  function leave(id) {
    const it = things.get(id);
    things.delete(id);
    edges = null;
    it.node.inert = true;
    animate(it.inner, [{}, { opacity: 0, transform: 'scale(0.4)' }], { duration: 170, fill: 'forwards' }).then(() => it.node.remove());
  }

  function layPaper() {
    if (!sheet?.tile || !screen.width) return;
    const by = doubled(view.zoom);
    const scale = view.zoom * by;
    const tile = sheet.size * scale;
    // One tile more than the screen, from a corner of a tile outside of it. (Whole pixels, or thin lines flicker.)
    const start = (middle, length) => {
      const at = length / 2 - middle * view.zoom;
      return (((at % tile) + tile) % tile) - tile;
    };
    const wide = `${Math.ceil(screen.width / 0.7 + sheet.size * 2)}px`;
    const tall = `${Math.ceil(screen.height / 0.7 + sheet.size * 2)}px`;
    if (paper.style.width !== wide || paper.style.height !== tall) Object.assign(paper.style, { width: wide, height: tall, backgroundSize: `${sheet.size}px` });
    paper.style.transform = `translate(${start(view.x, screen.width)}px, ${start(view.y, screen.height)}px) scale(${scale})`;
  }
  // While it moves, the world is one picture that the graphics chip pushes around; at rest it is drawn sharp.
  const rest = () => node.classList.remove('moving');
  function set(next) {
    view = next;
    node.classList.add('moving');
    clearTimeout(resting);
    resting = setTimeout(rest, 160);
    world.style.transform = `translate(${screen.width / 2}px, ${screen.height / 2}px) scale(${view.zoom}) translate(${-view.x}px, ${-view.y}px)`;
    layPaper();
    onView();
  }
  new ResizeObserver(() => canvas.measure()).observe(node);
  return canvas;
}
