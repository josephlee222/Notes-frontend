// The open board and everything around it: what a press on it, a button or a key does. The parts don't know each other; they meet here.
import ADD from 'notes-kit/icons/AddRounded';
import DRAW from 'notes-kit/icons/BrushOutlined';
import DELETE from 'notes-kit/icons/DeleteOutlineRounded';
import PHOTO from 'notes-kit/icons/ImageOutlined';
import LESS from 'notes-kit/icons/RemoveRounded';
import WORDS from 'notes-kit/icons/StickyNote2Outlined';
import FIT from 'notes-kit/icons/ZoomOutMapRounded';
import { animate, button, el, hideSnack, icon, isComposing, isTyping, letterOf, percent, reduced, say, snack, t, undoKey } from 'notes-kit';
import { urlOf } from './art.js';
import { PAPER } from './board.js';
import { createCanvas } from './canvas.js';
import { createDrawing } from './draw.js';
import { apart, around, boundsOf, clamp, freePlace, plain, SIZE } from './geometry.js';
import { createGestures } from './gestures.js';
import { kindOf } from './kinds.js';
import { stickerOf } from './packs/index.js';
import { paperOf } from './papers.js';
import { createPaperPanel } from './papers-panel.js';
import { createPhotos, picturesIn } from './photos.js';
import { createSelection } from './selection.js';
import { newId } from './store.js';
import { createTray, usedLast } from './tray.js';
import { askWords } from './wordsform.js';

const STICKERS = 'M12 2a10 10 0 0 0 0 20c.8 0 1.5-.2 2-.7l6.6-6.6c.5-.5.8-1.2.9-1.9.1-.3.5-.5.5-.8A10 10 0 0 0 12 2m0 18a8 8 0 1 1 7.9-9.3h-.4c-4.9 0-8.8 3.9-8.8 8.8 0 .2 0 .3.1.5zm1-.9c.2-3.3 2.8-6 6.1-6.2zM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3m5.5 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3';
const TOOLBAR = 84; // what the bar at the bottom takes, with the room around it

/**
 * dark(): the theme. recent: { get(), set(list) }, the stickers used last. top(): what lies over the upper edge, in pixels.
 * onChange(): what the app bar shows may be another.
 */
export function createPage({ dark, recent, top, onChange }) {
  let board = null; // the open one (board.js)
  let held = null; // what is in the hand: { id, was }
  let copied = null;
  let greeted = false;
  let withKeys = false; // the last thing that was pressed was a key

  // ---- The parts ----

  const canvas = createCanvas({
    board: () => board,
    label: t('This board'),
    keys: 'keys',
    onView() {
      selection.draw();
      zoomer();
    },
    onSize: () => shift({ calm: false }),
  });
  const keys = el('p', { id: 'keys', hidden: true }, t('The arrow keys move it, plus and minus change its size, the square brackets turn it, and Delete removes it. Enter goes to its buttons.'));
  const selection = createSelection({ canvas, run, room });
  const drawing = createDrawing({ canvas, board: () => board, newId, ink: () => paper().ink, onEnd: drawn });
  const tray = createTray({
    recent: recent.get,
    onPick: (what, { stay }) => add(what, null, { focus: !stay }),
    onCarry(what) {
      select(null);
      const { w, h } = kindOf({ ...what, x: 0, y: 0, turn: 0, size: 1 }).box(what);
      const by = canvas.view.zoom * bigness();
      return { w: w * by, h: h * by };
    },
    onDrop(what, p) {
      if (!p) return;
      const b = canvas.node.getBoundingClientRect();
      add(what, canvas.toBoard({ x: p.x - b.left, y: p.y - b.top }));
    },
    onMove: shift,
  });
  const papers = createPaperPanel({ dark, current: () => board?.paper, onPick: (id) => board.change({ [PAPER]: { paper: id } }, { what: 'paper' }), onMove: shift });
  const photos = createPhotos({ place: (item, at, on) => put(item, at, { on }), board: () => board, onState: onChange });

  const tool = (name, path, label, onclick) => el('button', { type: 'button', class: 'tool', 'data-tool': name, onclick }, icon(path), el('span', null, label));
  const bin = el('div', { class: 'bin', 'aria-hidden': 'true' }, icon(DELETE), el('span', null, t('Remove')));
  const tools = el(
    'div',
    { class: 'float tools', role: 'group', 'aria-label': t('Put on the board') },
    tool('stickers', STICKERS, t('Stickers'), () => toggle(tray)),
    tool('draw', DRAW, t('Draw'), () => draw()),
    tool('photo', PHOTO, t('Photo'), () => photos.choose()),
    tool('words', WORDS, t('Words'), () => write()),
    bin,
  );
  const scale = el('button', { type: 'button', class: 'scale', title: t('Real size'), onclick: () => canvas.zoom(middle(), 1 / canvas.view.zoom, { calm: true }) });
  const closerBy = (label, path, times) => button(label, { icon: path, round: true, class: 'fine', onclick: () => canvas.zoom(middle(), times, { calm: true }) });
  const all = button(t('Show everything'), { icon: FIT, round: true, onclick: () => showAll() });
  const closer = el('div', { class: 'float zoomer', role: 'group', 'aria-label': t('Zoom') }, closerBy(t('Further away'), LESS, 1 / 1.4), scale, closerBy(t('Closer'), ADD, 1.4), all);
  const some = ['strawberry', 'cat', 'sun'].map(stickerOf).filter(Boolean);
  const empty = el('div', { class: 'empty', hidden: true }, el('div', { class: 'some', 'aria-hidden': 'true' }, some.map((s) => el('img', { alt: '', src: urlOf(s) }))), el('h2', null, t('Nothing on this board yet')), el('p', null, t('Stick something on it: stickers, photos, a few words, or a drawing of your own.')));
  // (The bar comes first, so that nobody has to go through all the things to get to it.)
  const node = el('main', { class: 'page loading' }, tools, keys, canvas.node, empty, drawing.wet, selection.node, drawing.node, closer, tray.node, papers.node);
  const gestures = createGestures({
    surface: node,
    canvas,
    selection,
    act: {
      selected: () => selection.id,
      select,
      open(id) {
        const own = kindOf(board.get(id))?.tools(board.get(id)).find((x) => x.act);
        if (own) run(own.id, own);
      },
      lift(id) {
        const item = board?.get(id);
        if (!item || drawing.on) return null;
        select(id);
        held = { id, was: item };
        canvas.nodeOf(id)?.classList.add('lifted');
        return item;
      },
      move(id, item, over) {
        canvas.preview(id, item);
        canvas.nodeOf(id)?.classList.toggle('binned', !!over);
        node.classList.toggle('hot', !!over);
        selection.draw();
      },
      // (Only its place comes from the hand. The rest of it may have changed meanwhile: a photo got its address, or another device wrote.)
      drop(id, { x, y, turn, size }, over) {
        const { was } = letGo();
        const is = board.get(id);
        if (over && is) return remove(id);
        if (!is || (x === was.x && y === was.y && turn === was.turn && size === was.size)) return canvas.update([id], { quick: true });
        board.change({ [id]: { ...is, x, y, turn, size } }, { quick: true });
        canvas.stick(id);
      },
      putBack(id) {
        letGo();
        canvas.update([id], { quick: true });
        selection.draw();
      },
      bin(p) {
        const b = bin.getBoundingClientRect();
        const o = node.getBoundingClientRect();
        return p.x > b.left - o.left - 14 && p.x < b.right - o.left + 14 && p.y > b.top - o.top - 14;
      },
      busy(on) {
        node.classList.toggle('busy', on);
        node.classList.toggle('carrying', !!held && on);
        selection.quiet = on;
        if (on) hideSnack();
      },
      still: reduced,
      get pen() {
        return drawing.on ? drawing.pen : null;
      },
    },
  });
  function letGo() {
    const it = held;
    held = null;
    canvas.nodeOf(it.id)?.classList.remove('lifted', 'binned');
    node.classList.remove('hot');
    node.classList.remove('carrying');
    return it;
  }

  // ---- What is where ----

  const paper = () => paperOf(board?.paper, dark());
  function lay() {
    const look = paper();
    canvas.setPaper(look);
    node.style.setProperty('--sheet', look.colour);
    node.style.setProperty('--ink', look.ink);
  }
  const middle = () => {
    const r = room();
    const { width, height } = canvas.screen;
    return { x: (r.left + width - r.right) / 2, y: (r.top + height - r.bottom) / 2 };
  };
  function room() {
    const open = [tray, papers].find((p) => p.isOpen)?.covers || {};
    return { top: top(), left: 0, right: open.right || 0, bottom: Math.max(open.bottom || 0, TOOLBAR) };
  }
  let covered = { x: 0, y: 0 };
  /** A panel came or went, or the screen has another size: the middle of what could be seen stays in the middle of what is left. (Counted
   *  from where the board is on its way to: one panel may take the place of another.) */
  function shift({ calm = true } = {}) {
    const r = room();
    const now = { x: r.right / 2, y: (r.bottom - TOOLBAR) / 2 };
    // (For all that floats, also outside of this page: the message of the kit.)
    document.body.style.setProperty('--covered', `${r.bottom > TOOLBAR ? r.bottom : 0}px`);
    document.body.style.setProperty('--beside', `${r.right}px`);
    // With fingers there is no need for all of the zoom's buttons, and beside a panel or on a narrow board no room.
    node.classList.toggle('tight', matchMedia('(pointer: coarse)').matches || canvas.screen.width - r.right < 720);
    tools.firstChild.setAttribute('aria-expanded', String(tray.isOpen));
    const { x, y, zoom } = canvas.heading;
    if (canvas.bounds && (now.x !== covered.x || now.y !== covered.y)) canvas.look({ x: x + (now.x - covered.x) / zoom, y: y + (now.y - covered.y) / zoom, zoom }, { calm });
    covered = now;
    selection.draw();
    zoomer();
  }
  const showAll = (how = { calm: true }) => {
    const r = room();
    canvas.look(canvas.all({ top: r.top + 40, left: 32, right: r.right + 32, bottom: r.bottom + 24 }), how);
  };
  function zoomer() {
    scale.textContent = percent(canvas.view.zoom);
    closer.classList.toggle('lost', !canvas.whole);
  }
  function fill() {
    const none = !!board && !board.items.length;
    if (empty.hidden !== none) return;
    empty.hidden = !none;
  }

  function select(id, { focus = true } = {}) {
    const item = id && board.get(id);
    selection.set(item && kindOf(item) ? id : null);
    if (!focus) return;
    if (item) canvas.nodeOf(id)?.focus({ preventScroll: true });
    else if (canvas.node.contains(document.activeElement)) document.activeElement.blur();
  }

  // ---- Putting things there ----

  /** Things that are added while everything is seen from far or near aren't as small or big as those from before. */
  const bigness = () => Math.round(clamp(canvas.view.zoom ** -0.5, 0.5, 2.5) * 100) / 100;
  const tilt = (most) => Math.round((Math.random() * 2 - 1) * most * 10) / 10;

  /** Put a new thing at a point of the board, or where there is room for it. on: the board, when it may not be the open one any more. */
  function put(item, at = null, { turn = 4, select: too = true, focus = true, on = board } = {}) {
    const id = newId();
    const here = on === board;
    const it = { x: 0, y: 0, turn: tilt(turn), size: here ? bigness() : 1, z: on.top + 1, ...item };
    const box = kindOf(it).box(it);
    if (at) Object.assign(it, at);
    else {
      const r = room();
      const { zoom } = canvas.view;
      const taken = on.items.filter(([, x]) => kindOf(x)).map(([, x]) => boundsOf(x, kindOf(x).box(x)));
      const all = !here && around(taken);
      const from = here ? canvas.toBoard(middle()) : { x: all ? (all.left + all.right) / 2 : 0, y: all ? (all.top + all.bottom) / 2 : 0 };
      const reach = here ? { x: Math.max(0, ((canvas.screen.width - r.right) / zoom - box.w * it.size) / 2), y: Math.max(0, ((canvas.screen.height - r.bottom - r.top) / zoom - box.h * it.size) / 2) } : { x: Infinity, y: Infinity };
      Object.assign(it, freePlace(from, { w: box.w * it.size, h: box.h * it.size }, taken, reach));
    }
    on.change({ [id]: it });
    if (!here || !on.get(id)) return;
    if (too) select(id, { focus });
    say(t('{name} is on the board', { name: kindOf(it).name(it) }));
  }
  function add(what, at = null, { focus = true } = {}) {
    recent.set(usedLast(recent.get(), what));
    // (With the tray open on a phone there is no room for its buttons, and the next one is probably another sticker.)
    put(what, at, { turn: 9, select: !(tray.isOpen && room().bottom > TOOLBAR), focus });
  }
  async function write(id = null) {
    const item = id && board.get(id);
    const on = board;
    closePanels();
    const words = await askWords(item);
    if (!words || on !== board) return;
    const is = id && board.get(id);
    const changed = item && Object.fromEntries(Object.entries(words).filter(([name, value]) => value !== item[name]));
    // Both wrote, here and on another device: neither goes over the other.
    const both = is && changed.text && is.text !== item.text && is.text !== changed.text;
    if (!is || both) put({ kind: 'words', ...words }, null, { turn: words.style === 'note' ? 3 : 0 });
    else if (Object.keys(changed).length) board.change({ [id]: { ...is, ...changed } }, { quick: true });
    if (both) snack(t('These words were changed on another device meanwhile. Yours are beside them.'));
    selection.draw();
  }
  function draw(id = null) {
    closePanels();
    select(null);
    hideSnack();
    drawing.start(id);
    gestures.toDraw();
    canvas.idle = true;
    node.classList.add('drawing');
    if (withKeys) drawing.focus();
    empty.classList.add('faint');
    animate(drawing.node, [{ opacity: 0, transform: 'translate(-50%, 24px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }]);
    onChange();
  }
  function drawn(id) {
    node.classList.remove('drawing');
    canvas.idle = false;
    empty.classList.remove('faint');
    animate(tools, [{ opacity: 0, transform: 'translate(-50%, 24px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }]);
    if (id) select(id);
    else tools.querySelector('[data-tool="draw"]').focus({ preventScroll: true });
    onChange();
  }

  // ---- What can be done with a thing ----

  function run(what, own) {
    const id = selection.id;
    const item = board.get(id);
    if (!item) return;
    if (own?.act === 'draw') return draw(id);
    if (own?.act === 'write') return write(id);
    if (own?.change) {
      board.change({ [id]: own.change(item) }, { quick: true });
      return selection.draw();
    }
    if (what === 'delete') return remove(id);
    if (what === 'copy') {
      const far = 28 / canvas.view.zoom;
      return void put({ ...item, x: item.x + far, y: item.y + far, z: board.top + 1 }, { x: item.x + far, y: item.y + far });
    }
    if (what === 'flip') {
      const { flip, ...rest } = item;
      board.change({ [id]: flip ? rest : { ...rest, flip: true } }, { quick: true });
    }
    if (what === 'front' || what === 'back') {
      const last = what === 'front' ? board.items.at(-1)?.[0] : board.items[0]?.[0];
      if (last !== id) board.change({ [id]: { ...item, z: what === 'front' ? board.top + 1 : board.bottom - 1 } }, { quick: true });
      canvas.stick(id);
      say(what === 'front' ? t('It is on top now') : t('It is under everything now'));
    }
  }
  function remove(id) {
    const item = board.get(id);
    if (!item) return;
    const on = board;
    const next = selection.id === id && canvas.nodeOf(id)?.contains(document.activeElement);
    board.change({ [id]: null });
    if (next) tools.querySelector('button').focus({ preventScroll: true });
    snack(t('Removed from the board'), { undo: () => on === board && board.get(id) === null && board.change({ [id]: item }) });
  }
  function step(way) {
    const ids = board?.[way]();
    if (!ids) return;
    hideSnack();
    say(way === 'undo' ? t('Undone') : t('Redone'));
    const shown = ids.filter((id) => board.get(id) && canvas.shown(id));
    if (!shown.length) return;
    // What changed may be somewhere else on the board.
    const { width, height } = canvas.screen;
    const inSight = shown.some((id) => {
      const p = canvas.toScreen(canvas.shown(id));
      return p.x > 0 && p.y > 0 && p.x < width && p.y < height;
    });
    if (!inSight) canvas.look({ ...canvas.view, x: canvas.shown(shown[0]).x, y: canvas.shown(shown[0]).y }, { calm: true });
  }

  // ---- Keys ----

  const PUSH = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function key(e) {
    if (!board || isComposing(e) || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && !e.repeat) {
      if (gestures.cancel()) return;
      if (tray.isOpen || papers.isOpen) return closePanels();
      if (drawing.on) return drawing.stop();
      if (selection.node.contains(document.activeElement)) return canvas.nodeOf(selection.id)?.focus({ preventScroll: true });
      return select(null);
    }
    if (isTyping(e) || gestures.busy) return;
    const way = undoKey(e);
    if (way) return done(e, () => step(way));
    const id = selection.id;
    const item = id && board.get(id);
    if ((e.ctrlKey || e.metaKey) && letterOf(e) === 'd') return done(e, () => item && run('copy'));
    // (On many keyboards the brackets are made with AltGr, which is Ctrl and Alt on Windows, or with Option.)
    if (e.metaKey || ((e.ctrlKey || e.altKey) && !(e.altKey && '[]'.includes(e.key)))) return;
    if (e.key === ' ' && !e.target.closest?.('button')) return done(e, () => (gestures.space = true));
    if (e.target.closest?.('.panel, .snack')) return;
    if (e.key === 'Home') return done(e, () => showAll());
    const by = PUSH[e.key];
    if (by) {
      const far = (e.shiftKey ? 40 : 8) * (item ? 1 : -5);
      if (!item) return done(e, () => canvas.pan(by[0] * far, by[1] * far));
      return done(e, () => nudge({ ...item, x: item.x + (by[0] * far) / canvas.view.zoom, y: item.y + (by[1] * far) / canvas.view.zoom }, 'move'));
    }
    if (e.key === '+' || e.key === '=') return done(e, () => (item ? nudge({ ...item, size: clamp(item.size * 1.08, SIZE.least, SIZE.most) }, 'size') : canvas.zoom(middle(), 1.2, { calm: !e.repeat })));
    if (e.key === '-' || e.key === '_') return done(e, () => (item ? nudge({ ...item, size: clamp(item.size / 1.08, SIZE.least, SIZE.most) }, 'size') : canvas.zoom(middle(), 1 / 1.2, { calm: !e.repeat })));
    if (!item) return;
    if (e.key === '[' || e.key === ']') return done(e, () => nudge({ ...item, turn: plain(Math.round(item.turn + (e.key === ']' ? 5 : -5))) }, 'turn'));
    if (e.key === 'Delete' || e.key === 'Backspace') return done(e, () => remove(id));
    if (e.key === 'PageUp') return done(e, () => run('front'));
    if (e.key === 'PageDown') return done(e, () => run('back'));
  }
  const done = (e, fn) => {
    e.preventDefault();
    fn();
  };
  function nudge(item, what) {
    board.change({ [selection.id]: item }, { what: `${what} ${selection.id}`, quick: true });
    comeAlong(item);
    // (Once the key is let go: a key that is held down would go on talking.)
    say(what === 'move' ? t('Moved') : what === 'size' ? percent(item.size) : t('Turned to {n}°', { n: item.turn }), 600);
  }
  /** Whoever goes by keys sees where they are. */
  function comeAlong(item) {
    const p = canvas.toScreen(item);
    const r = room();
    const { width, height } = canvas.screen;
    const dx = p.x < 60 ? 60 - p.x : p.x > width - r.right - 60 ? width - r.right - 60 - p.x : 0;
    const least = r.top + 60;
    const dy = p.y < least ? least - p.y : p.y > height - r.bottom - 40 ? height - r.bottom - 40 - p.y : 0;
    if (dx || dy) canvas.pan(dx, dy);
  }
  canvas.node.addEventListener('focusin', (e) => {
    const id = e.target.dataset?.id;
    if (!id || id === selection.id) return;
    selection.set(id);
    comeAlong(canvas.shown(id));
  });
  // (A tap was handled by the time it is a click. What else clicks is a key, or a screen reader.)
  canvas.node.addEventListener('click', (e) => {
    const id = e.target.closest('.thing')?.dataset.id;
    if (!id || e.detail) return;
    select(id);
    selection.focus();
  });
  addEventListener('keydown', () => (withKeys = true), true);
  addEventListener('pointerdown', () => (withKeys = false), true);
  addEventListener('keydown', key);
  // (Heard first, for a dialog may have opened meanwhile, and that keeps its keys to itself.)
  addEventListener('keyup', (e) => e.key === ' ' && (gestures.space = false), true);
  addEventListener('blur', () => (gestures.space = false));

  // ---- The clipboard, and files dropped on the board ----

  const typing = () => isTyping({ target: document.activeElement }) || !!document.querySelector('dialog[open]');
  const SAYS = (item) => (item.kind === 'words' ? item.text : kindOf(item).name(item));
  function copy(e) {
    const item = selection.id && board?.get(selection.id);
    if (!item || typing()) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', SAYS(item));
    copied = item;
    if (e.type === 'cut') remove(selection.id);
    else say(t('Copied'));
  }
  addEventListener('copy', copy);
  addEventListener('cut', copy);
  addEventListener('paste', (e) => {
    if (typing() || !board || drawing.on) return;
    const files = picturesIn(e.clipboardData);
    const text = e.clipboardData.getData('text/plain').trim();
    if (!files.length && !text) return;
    e.preventDefault();
    if (files.length) return photos.add(files);
    if (copied && text === SAYS(copied).trim()) {
      const { turn, size } = copied;
      return void put({ ...apart(copied), turn, size });
    }
    put({ kind: 'words', text: text.slice(0, 600), style: 'note', colour: 'yellow' }, null, { turn: 3 });
  });
  const brings = (e) => e.dataTransfer?.types.includes('Files');
  addEventListener('dragover', (e) => {
    if (!brings(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    node.classList.add('receiving');
  });
  addEventListener('dragleave', (e) => e.relatedTarget || node.classList.remove('receiving'));
  addEventListener('drop', (e) => {
    if (!brings(e)) return;
    e.preventDefault();
    node.classList.remove('receiving');
    const b = canvas.node.getBoundingClientRect();
    if (board && !drawing.on) photos.add([...e.dataTransfer.files], canvas.toBoard({ x: e.clientX - b.left, y: e.clientY - b.top }));
  });

  const toggle = (panel) => {
    if (panel.isOpen) return panel.close();
    closePanels();
    select(null);
    panel.open();
  };
  function closePanels() {
    tray.close();
    papers.close();
  }

  return {
    node,
    photos,
    papers: () => toggle(papers),
    get board() {
      return board;
    },
    get drawing() {
      return drawing.on;
    },
    get paper() {
      return paper();
    },
    stopDrawing: () => drawing.stop(),
    undo: () => step('undo'),
    redo: () => step('redo'),
    /** Show a board. ready: whether it is known what is on it. */
    open(next, ready) {
      if (drawing.on) drawing.stop();
      closePanels();
      selection.set(null);
      hideSnack();
      board = next;
      greeted = false;
      node.classList.add('loading');
      lay();
      canvas.open();
      if (ready) this.ready();
    },
    /** What is on the board is known now. */
    ready() {
      if (greeted) return;
      greeted = true;
      node.classList.remove('loading');
      lay();
      canvas.open();
      canvas.measure();
      showAll({});
      canvas.greet();
      fill();
      zoomer();
    },
    /** Things of the board came, went or changed. */
    update(ids, how = {}) {
      if (ids.includes(PAPER)) {
        lay();
        papers.draw();
      }
      const mine = held && ids.includes(held.id);
      canvas.update(mine ? ids.filter((id) => id !== held.id) : ids, how);
      if (selection.id && !board.get(selection.id)) selection.set(null);
      selection.draw();
      if (greeted) fill();
      zoomer();
      onChange();
    },
    /** Another theme: other papers, another ink. */
    restyle() {
      lay();
      papers.draw();
    },
    /** Something came or went at the upper edge. */
    redraw: () => selection.draw(),
    /** The font for words came, and with it other sizes. */
    remeasure() {
      canvas.again('words');
      selection.draw();
    },
  };
}
