// What fingers, a mouse, a pen, a wheel and a trackpad do on the board, told as what they mean:
//
//   one finger on a thing moves it, beside the things it moves the board; two fingers turn a thing and make it bigger when they are on
//   it, else they bring the board closer; the handle of the selected thing turns it and makes it bigger with one finger. While
//   someone draws, one finger draws.
import { clamp, pinched, plain, pulled, settled, SIZE } from './geometry.js';

const SLOP = { mouse: 4, pen: 5, touch: 9 }; // so far a press may wander
const NEAR = { mouse: 2, pen: 6, touch: 14 }; // so far beside a thing it is still touched
const EDGE = 34; // this close to an edge, the board comes along
const TWICE = 330;

/**
 * act: what happens on the board (page.js)
 *   selected()  its id or null        select(id)          open(id): pressed twice
 *   lift(id) -> item or null          a hand takes it, to move(id, item, over) it, and to drop(id, item, over) it or putBack(id);
 *                                     over: it is held over the bin
 *   bin(p) -> whether a point is over the bin          still() -> whether the person prefers less motion
 *   pen: null, or { begin(p), go(points), end(), cancel() } while someone draws; p: { x, y } on the screen
 *   busy(on)                          a hand is on the board, or no more
 */
export function createGestures({ surface, canvas, selection, act }) {
  const fingers = new Map(); // id -> { x, y, type }
  let now = null; // what is going on: { does: 'press' | 'pan' | 'pinch' | 'move' | 'pull' | 'turn' | 'draw', ... }
  let space = false;
  let penSeen = false; // someone draws with a pen: then fingers and the hand only move the board
  let fling = 0;
  let edging = 0;
  let last = { at: 0 };

  const box = () => surface.getBoundingClientRect();
  const point = (e, b = box()) => ({ x: e.clientX - b.left, y: e.clientY - b.top });
  const pair = () => [...fingers.values()].slice(0, 2).map(({ x, y }) => ({ x, y }));
  const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function start(next) {
    now = next;
    surface.dataset.does = next?.does || '';
    act.busy(!!next && next.does !== 'press');
    if (next?.does !== 'move') stopEdging();
  }

  // ---- A thing in the hand ----

  function takeUp(id, at) {
    const item = act.lift(id);
    if (!item) return start({ does: 'pan', at, path: [] });
    const p = canvas.toBoard(at);
    start({ does: 'move', id, item, grip: { x: item.x - p.x, y: item.y - p.y }, at, over: false });
  }
  function carry(at) {
    now.at = at;
    const p = canvas.toBoard(at);
    now.item = { ...now.item, x: p.x + now.grip.x, y: p.y + now.grip.y };
    now.over = act.bin(at);
    act.move(now.id, now.item, now.over);
    edgeOn();
  }
  /** At the edge of the screen the board comes along. */
  function edgeOn() {
    const { width, height } = canvas.screen;
    const push = (at, long) => (at < EDGE ? (EDGE - at) / EDGE : at > long - EDGE ? (long - EDGE - at) / EDGE : 0);
    now.push = now.over ? { x: 0, y: 0 } : { x: clamp(push(now.at.x, width), -1, 1), y: clamp(push(now.at.y, height), -1, 1) };
    if (edging || (!now.push.x && !now.push.y)) return;
    let before = performance.now();
    const step = (t) => {
      if (now?.does !== 'move' || (!now.push.x && !now.push.y)) return (edging = 0);
      const long = Math.min(40, t - before) * 0.6;
      before = t;
      canvas.pan(now.push.x * long, now.push.y * long);
      edging = requestAnimationFrame(step);
      carry(now.at);
    };
    edging = requestAnimationFrame(step);
  }
  function stopEdging() {
    cancelAnimationFrame(edging);
    edging = 0;
  }

  function twoFingers() {
    const [a, b] = pair();
    const selected = act.selected();
    const at = [a, b].map((p) => canvas.at(p, NEAR.touch));
    // On the thing that is in the hand, on the selected one (where small, close to it), or both on the same one.
    const inHand = ['move', 'turn'].includes(now?.does) ? now : null;
    const id = inHand ? inHand.id : selected && (at.includes(selected) || onSelected(a) || onSelected(b)) ? selected : at[0] && at[0] === at[1] ? at[0] : null;
    const item = !act.pen && id ? inHand?.item || act.lift(id) : null;
    if (item) start({ does: 'pull', id, item, was: item, from: [canvas.toBoard(a), canvas.toBoard(b)] });
    else start({ does: 'pinch', view: canvas.view, from: [a, b] });
  }
  function onSelected(p) {
    const id = act.selected();
    const item = id && canvas.shown(id);
    if (!item) return false;
    const { w, h } = canvas.boxOf(item);
    const q = canvas.within(item, p);
    const near = 10 / canvas.view.zoom / item.size;
    return Math.abs(q.x) <= w / 2 + near && Math.abs(q.y) <= h / 2 + near;
  }

  // ---- Fingers ----

  function down(e) {
    if (e.target.closest('.float') || (e.pointerType === 'mouse' && e.button > 1)) return;
    // (No text selection, no dragging of pictures; the focus is given in tap().)
    e.preventDefault();
    stopFling();
    canvas.look(canvas.view);
    // Whoever draws with a pen rests a hand on the screen: that is no finger while the pen is down, and gives way when it comes.
    if (act.pen && e.pointerType === 'touch' && [...fingers.values()].some((f) => f.type === 'pen')) return;
    if (act.pen && e.pointerType === 'pen') {
      penSeen = true;
      if (now?.does === 'draw') act.pen.cancel();
      fingers.clear();
      start(null);
    }
    if (fingers.size >= 2) return;
    const p = point(e);
    fingers.set(e.pointerId, { ...p, type: e.pointerType });
    try {
      surface.setPointerCapture(e.pointerId);
    } catch {
      /* it is up again already */
    }
    if (fingers.size === 2) {
      if (now?.does === 'draw') {
        // (A line that is well on its way isn't the first of two fingers.)
        if (now.long > 24) return void fingers.delete(e.pointerId);
        act.pen.cancel();
      }
      return twoFingers();
    }
    if (e.button === 1 || space) return start({ does: 'pan', at: p, path: [] });
    if (act.pen) {
      if (penSeen && e.pointerType === 'touch') return start({ does: 'pan', at: p, path: [] });
      start({ does: 'draw', at: p, long: 0 });
      return act.pen.begin(p, e.pointerType);
    }
    const kind = e.pointerType;
    const selected = act.selected();
    if (selection.onHandle(p, kind === 'touch' ? 12 : 2)) {
      const item = act.lift(selected);
      if (item) {
        const middle = canvas.toScreen(item);
        return start({ does: 'turn', id: selected, item, was: item, middle, far: Math.max(6, apart(p, middle)), angle: Math.atan2(p.y - middle.y, p.x - middle.x) });
      }
    }
    const hit = canvas.at(p, NEAR[kind]);
    // The selected thing is what moves when it is under the finger, also where another lies on it, and in the empty parts of its outline.
    const grab = selected && (canvas.touches(selected, p, NEAR[kind]) || (!hit && onSelected(p))) ? selected : hit;
    start({ does: 'press', at: p, hit, grab, slop: SLOP[kind] || SLOP.touch });
  }

  function move(e) {
    const finger = fingers.get(e.pointerId);
    if (!finger || !now) return;
    const b = box();
    const p = point(e, b);
    const before = { x: finger.x, y: finger.y };
    finger.x = p.x;
    finger.y = p.y;
    if (now.does === 'press') {
      if (apart(p, now.at) < now.slop) return;
      const from = now.at;
      if (now.grab) takeUp(now.grab, from);
      else start({ does: 'pan', at: p, path: [] });
      if (now.does === 'move') carry(p);
      // (A finger doesn't notice where it began, but the board would jump under it. A mouse stays on its spot.)
      else if (finger.type === 'mouse') canvas.pan(p.x - from.x, p.y - from.y);
    } else if (now.does === 'pan') {
      now.path.push({ t: e.timeStamp, dx: p.x - before.x, dy: p.y - before.y });
      canvas.pan(p.x - before.x, p.y - before.y);
    } else if (now.does === 'draw') {
      now.long += apart(p, before);
      const all = e.getCoalescedEvents?.();
      act.pen?.go((all?.length ? all : [e]).map((x) => point(x, b)));
    } else if (now.does === 'move') carry(p);
    else if (now.does === 'pinch' && fingers.size === 2) canvas.look(pinched(now.view, canvas.screen, now.from, pair()));
    else if (now.does === 'pull' && fingers.size === 2) {
      const next = pulled(now.was, now.from, pair().map(canvas.toBoard));
      now.item = { ...next, turn: settled(next.turn) };
      act.move(now.id, now.item, false);
    } else if (now.does === 'turn') {
      const size = clamp((now.was.size * Math.max(6, apart(p, now.middle))) / now.far, SIZE.least, SIZE.most);
      const by = ((Math.atan2(p.y - now.middle.y, p.x - now.middle.x) - now.angle) * 180) / Math.PI;
      const turn = plain(now.was.turn + by);
      now.item = { ...now.was, size, turn: e.shiftKey ? plain(Math.round(turn / 15) * 15) : settled(turn) };
      act.move(now.id, now.item, false);
    }
  }

  function up(e) {
    if (!fingers.delete(e.pointerId)) return;
    const done = now;
    const left = [...fingers.values()][0];
    if (done?.does === 'press') {
      start(null);
      if (e.type === 'pointerup') tap(done, e);
    } else if (done?.does === 'pan') {
      start(null);
      if (e.type === 'pointerup') letGo(done.path, e.timeStamp);
    } else if (done?.does === 'draw') {
      start(null);
      if (e.type === 'pointerup') act.pen?.end();
      else act.pen?.cancel();
    } else if (done?.does === 'move' || done?.does === 'turn') {
      start(null);
      act.drop(done.id, done.item, done.does === 'move' && e.type === 'pointerup' && done.over);
    } else if (done?.does === 'pinch') {
      // The finger that is still there goes on moving the board.
      start(left ? { does: 'pan', at: left, path: [] } : null);
    } else if (done?.does === 'pull') {
      const p = left && canvas.toBoard(left);
      if (left) start({ does: 'move', id: done.id, item: done.item, grip: { x: done.item.x - p.x, y: done.item.y - p.y }, at: { x: left.x, y: left.y }, over: false });
      else {
        start(null);
        act.drop(done.id, done.item, false);
      }
    }
  }

  function tap({ hit, at }, e) {
    const twice = hit && last.hit === hit && e.timeStamp - last.at < TWICE && apart(at, last.p) < 24;
    last = { at: twice ? 0 : e.timeStamp, hit, p: at };
    act.select(hit);
    if (twice) act.open(hit);
  }

  // ---- The board goes on a little after it is let go ----

  function letGo(path, at) {
    const recent = path.filter((m) => at - m.t < 90);
    const long = recent.length > 1 ? at - recent[0].t : 0;
    if (long < 8) return;
    let vx = recent.reduce((s, m) => s + m.dx, 0) / long;
    let vy = recent.reduce((s, m) => s + m.dy, 0) / long;
    if (Math.hypot(vx, vy) < 0.25 || act.still()) return;
    let before = performance.now();
    const step = (t) => {
      // (Something else moves the board now: a button was pressed.)
      if (canvas.moving) return void (fling = 0);
      const ms = Math.min(40, t - before);
      before = t;
      canvas.pan(vx * ms, vy * ms);
      const slower = 0.9955 ** ms;
      vx *= slower;
      vy *= slower;
      fling = Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(step) : 0;
    };
    fling = requestAnimationFrame(step);
  }
  function stopFling() {
    cancelAnimationFrame(fling);
    fling = 0;
  }

  // ---- Wheel and trackpad ----

  function wheel(e) {
    // (Panels scroll by themselves. Over the other things that float it is the board that is meant.)
    const panel = e.target.closest('.panel');
    if (panel && !e.ctrlKey) return;
    e.preventDefault();
    if (panel || fingers.size) return;
    stopFling();
    const by = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1;
    // (Pinching on a trackpad comes as a wheel with Ctrl.)
    if (e.ctrlKey || e.metaKey) canvas.zoom(point(e), Math.exp(-clamp(e.deltaY * by, -60, 60) * 0.0085));
    else if (e.shiftKey && !e.deltaX) canvas.pan(-e.deltaY * by, 0);
    else canvas.pan(-e.deltaX * by, -e.deltaY * by);
  }
  // Safari on a Mac tells of pinching in its own way. (On an iPhone the fingers above are the same thing.)
  let pinch = 1;
  const gesture = (e) => {
    e.preventDefault();
    if (fingers.size) return;
    if (e.type === 'gesturechange') canvas.zoom(point(e), e.scale / pinch);
    pinch = e.type === 'gestureend' ? 1 : e.scale;
  };

  surface.addEventListener('pointerdown', down);
  surface.addEventListener('pointermove', move);
  surface.addEventListener('pointerup', up);
  surface.addEventListener('pointercancel', up);
  surface.addEventListener('lostpointercapture', (e) => fingers.has(e.pointerId) && up(e));
  surface.addEventListener('wheel', wheel, { passive: false });
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) surface.addEventListener(type, gesture);
  // (Safari on touch screens would else make text of the page selectable, or zoom the page.)
  surface.addEventListener('touchstart', (e) => e.target.closest('.float') || (e.cancelable && e.preventDefault()), { passive: false });
  surface.addEventListener('mousedown', (e) => e.target.closest('.float') || e.preventDefault());
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  surface.addEventListener('dragstart', (e) => e.preventDefault());
  // (Firefox on Linux pastes with the middle button, which moves the board here.)
  surface.addEventListener('auxclick', (e) => e.button === 1 && !e.target.closest('input') && e.preventDefault());

  return {
    /** Space is held down: the mouse moves the board, whatever is under it. */
    set space(on) {
      space = on;
      surface.classList.toggle('grabbing', on);
    },
    get busy() {
      return !!now && now.does !== 'press';
    },
    /** Someone begins to draw: with a finger, until a pen comes. */
    toDraw: () => (penSeen = false),
    /** Put what is in the hand back where it was, or take back the line that is being drawn. Gives whether something was. */
    cancel() {
      if (!now || !['move', 'pull', 'turn', 'draw'].includes(now.does)) return false;
      const { does, id } = now;
      fingers.clear();
      start(null);
      if (does === 'draw') act.pen?.cancel();
      else act.putBack(id);
      return true;
    },
  };
}
