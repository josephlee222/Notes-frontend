// The open board and everything around it: what a press on it, a button or a key does. The parts don't know each other; they meet here.
import { urlOf } from './art.js';
import { PAPER } from './board.js';
import { createCanvas } from './canvas.js';
import { createDrawing } from './draw.js';
import { animate, el, icon, iconButton, isComposing, reduced, say } from './dom.js';
import { apart, boundsOf, clamp, freePlace, plain, SIZE } from './geometry.js';
import { createGestures } from './gestures.js';
import { percent, t } from './i18n.js';
import { kindOf } from './kinds.js';
import { stickerOf } from './packs/index.js';
import { paperOf } from './papers.js';
import { createPaperPanel } from './papers-panel.js';
import { createPhotos, picturesIn } from './photos.js';
import { createSelection } from './selection.js';
import { hideSnack, snack } from './snack.js';
import { newId } from './store.js';
import { createTray, usedLast } from './tray.js';
import { askWords } from './wordsform.js';

const TOOLBAR = 84; // what the bar at the bottom takes, with the room around it

/**
 * dark(): the theme. recent: { get(), set(list) }, the stickers used last. onChange(): what the app bar shows may be another.
 */
export function createPage({ dark, recent, onChange }) {
  let board = null; // the open one (board.js)
  let held = null; // what is in the hand: { id, was }
  let copied = null;
  let greeted = false;

  // ---- The parts ----

  const canvas = createCanvas({
    board: () => board,
    onView() {
      selection.draw();
      zoomer();
    },
    onPicture: () => {},
  });
  const selection = createSelection({ canvas, run, room });
  const drawing = createDrawing({ canvas, board: () => board, newId, ink: () => paper().ink, onEnd: drawn });
  const tray = createTray({
    recent: recent.get,
    onPick: (what) => add(what),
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
  const photos = createPhotos({ place: put, board: () => board, onState: onChange });

  const tool = (name, label, onclick) => el('button', { type: 'button', class: 'tool', 'data-tool': name, onclick }, icon(name), el('span', null, label));
  const bin = el('div', { class: 'bin', 'aria-hidden': 'true' }, icon('delete'), el('span', null, t('Remove')));
  const tools = el(
    'div',
    { class: 'float tools', role: 'group', 'aria-label': t('Put on the board') },
    tool('stickers', t('Stickers'), () => toggle(tray)),
    tool('draw', t('Draw'), () => draw()),
    tool('photo', t('Photo'), () => photos.choose()),
    tool('words', t('Words'), () => write()),
    bin,
  );
  const scale = el('button', { type: 'button', class: 'scale', title: t('Real size'), onclick: () => canvas.zoom(middle(), 1 / canvas.view.zoom, { calm: true }) });
  const all = iconButton('fit', t('Show everything'), () => showAll());
  const closer = el('div', { class: 'float zoomer', role: 'group', 'aria-label': t('Zoom') }, iconButton('minus', t('Further away'), () => canvas.zoom(middle(), 1 / 1.4, { calm: true }), { class: 'round fine' }), scale, iconButton('add', t('Closer'), () => canvas.zoom(middle(), 1.4, { calm: true }), { class: 'round fine' }), all);
  const some = ['strawberry', 'cat', 'sun'].map(stickerOf).filter(Boolean);
  const empty = el('div', { class: 'empty', hidden: true }, el('div', { class: 'some', 'aria-hidden': 'true' }, some.map((s) => el('img', { alt: '', src: urlOf(s) }))), el('h2', null, t('Nothing on this board yet')), el('p', null, t('Stick something on it: stickers, photos, a few words, or a drawing of your own.')));
  const node = el('main', { class: 'page loading' }, canvas.node, empty, drawing.wet, selection.node, tools, drawing.node, closer, tray.node, papers.node);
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
      drop(id, item, over) {
        const { was } = letGo();
        if (over) return remove(id);
        if (item.x === was.x && item.y === was.y && item.turn === was.turn && item.size === was.size) return canvas.preview(id, was);
        board.change({ [id]: item }, { quick: true });
        canvas.stick(id);
      },
      putBack(id) {
        canvas.preview(id, letGo().was);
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
    return { top: 0, left: 0, right: open.right || 0, bottom: Math.max(open.bottom || 0, TOOLBAR) };
  }
  let covered = { x: 0, y: 0 };
  /** A panel came or went: the middle of what could be seen stays in the middle of what is left. */
  function shift() {
    const r = room();
    const now = { x: r.right / 2, y: (r.bottom - TOOLBAR) / 2 };
    node.style.setProperty('--covered', `${r.bottom > TOOLBAR ? r.bottom : 0}px`);
    node.style.setProperty('--beside', `${r.right}px`);
    tools.firstChild.setAttribute('aria-expanded', String(tray.isOpen));
    if (canvas.bounds) canvas.look({ ...canvas.view, x: canvas.view.x + (now.x - covered.x) / canvas.view.zoom, y: canvas.view.y + (now.y - covered.y) / canvas.view.zoom }, { calm: true });
    covered = now;
    selection.draw();
    zoomer();
  }
  const showAll = (how = { calm: true }) => {
    const r = room();
    canvas.look(canvas.all({ top: 40, left: 32, right: r.right + 32, bottom: r.bottom + 24 }), how);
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

  function select(id) {
    const item = id && board.get(id);
    selection.set(item && kindOf(item) ? id : null);
    if (item) canvas.nodeOf(id)?.focus({ preventScroll: true });
    else if (canvas.node.contains(document.activeElement)) document.activeElement.blur();
  }

  // ---- Putting things there ----

  /** Things that are added while everything is seen from far or near aren't as small or big as those from before. */
  const bigness = () => Math.round(clamp(canvas.view.zoom ** -0.5, 0.5, 2.5) * 100) / 100;
  const tilt = (most) => Math.round((Math.random() * 2 - 1) * most * 10) / 10;

  /** Put a new thing at a point of the board, or where there is room for it. Gives its id. */
  function put(item, at = null, { turn = 4, select: too = true } = {}) {
    const id = newId();
    const it = { x: 0, y: 0, turn: tilt(turn), size: bigness(), z: board.top + 1, ...item };
    const box = kindOf(it).box(it);
    if (at) Object.assign(it, at);
    else {
      const r = room();
      const { zoom } = canvas.view;
      const reach = { x: Math.max(0, ((canvas.screen.width - r.right) / zoom - box.w * it.size) / 2), y: Math.max(0, ((canvas.screen.height - r.bottom - r.top) / zoom - box.h * it.size) / 2) };
      const taken = board.items.filter(([, x]) => kindOf(x)).map(([, x]) => boundsOf(x, kindOf(x).box(x)));
      Object.assign(it, freePlace(canvas.toBoard(middle()), { w: box.w * it.size, h: box.h * it.size }, taken, reach));
    }
    board.change({ [id]: it });
    if (too) select(id);
    say(t('{name} is on the board', { name: kindOf(it).name(it) }));
    return id;
  }
  function add(what, at = null) {
    recent.set(usedLast(recent.get(), what));
    // (With the tray open on a phone there is no room for its buttons, and the next one is probably another sticker.)
    put(what, at, { turn: 9, select: !(tray.isOpen && room().bottom > TOOLBAR) });
  }
  async function write(id = null) {
    const item = id && board.get(id);
    const on = board;
    closePanels();
    const words = await askWords(item);
    if (!words || on !== board) return;
    if (id && board.get(id)) board.change({ [id]: { ...board.get(id), ...words } }, { quick: true });
    else put({ kind: 'words', ...words }, null, { turn: words.style === 'note' ? 3 : 0 });
    selection.draw();
  }
  function draw(id = null) {
    closePanels();
    select(null);
    hideSnack();
    drawing.start(id);
    node.classList.add('drawing');
    empty.classList.add('faint');
    animate(drawing.node, [{ opacity: 0, transform: 'translate(-50%, 24px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }]);
    onChange();
  }
  function drawn(id) {
    node.classList.remove('drawing');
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
    snack(t('Taken off the board'), { label: t('Undo'), run: () => on === board && board.get(id) === null && board.change({ [id]: item }) });
  }
  function step(way) {
    const ids = board?.[way]();
    if (!ids) return;
    hideSnack();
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
    const field = e.target.closest?.('input, textarea, select');
    if (!board || isComposing(e) || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && !e.repeat) {
      if (gestures.cancel()) return;
      if (tray.isOpen || papers.isOpen) return closePanels();
      if (drawing.on) return drawing.stop();
      if (selection.node.contains(document.activeElement)) return canvas.nodeOf(selection.id)?.focus({ preventScroll: true });
      return select(null);
    }
    if (field || gestures.busy) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const letter = e.key.toLowerCase();
    if (ctrl && letter === 'z') return done(e, () => step(e.shiftKey ? 'redo' : 'undo'));
    if (ctrl && letter === 'y') return done(e, () => step('redo'));
    const id = selection.id;
    const item = id && board.get(id);
    if (ctrl && letter === 'd') return done(e, () => item && run('copy'));
    if (ctrl || e.altKey) return;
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
  }
  /** Whoever goes by keys sees where they are. */
  function comeAlong(item) {
    const p = canvas.toScreen(item);
    const r = room();
    const { width, height } = canvas.screen;
    const dx = p.x < 60 ? 60 - p.x : p.x > width - r.right - 60 ? width - r.right - 60 - p.x : 0;
    const dy = p.y < 60 ? 60 - p.y : p.y > height - r.bottom - 40 ? height - r.bottom - 40 - p.y : 0;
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
  addEventListener('keydown', key);
  addEventListener('keyup', (e) => e.key === ' ' && (gestures.space = false));
  addEventListener('blur', () => (gestures.space = false));

  // ---- The clipboard, and files dropped on the board ----

  const typing = () => !!document.activeElement?.closest?.('input, textarea') || !!document.querySelector('dialog[open]');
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
    /** The font for words came, and with it other sizes. */
    remeasure() {
      canvas.again('words');
      selection.draw();
    },
  };
}
