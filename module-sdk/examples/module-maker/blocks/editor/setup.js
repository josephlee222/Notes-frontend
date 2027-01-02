// The place where the blocks are: makes it, puts the saved blocks in, tells when they are others, and does what is asked from outside. No React here (../BlocksEditor.jsx has that).
import * as Blockly from 'blockly/core';
import { reduced } from 'notes-kit/react';
import { renameCalls, topBlocks } from '../edit.js';
import { blockOf } from '../catalogue.js';
import { readBlocks } from '../generate.js';
import { defineBlocks, defineUnknown } from './define.js';
import { fillDrawers, PLUGINS, SEARCH, toolbox } from './drawers.js';
import { Choice } from './fields.js';
import { emptyBody, gapFor } from './gap.js';
import { GROWS } from './grow.js';
import { themeFor } from './look.js';
import './menus.js';
import './renderer.js';
import { setWorld } from './world.js';

const { Events, registry, serialization } = Blockly;
const EDGE = 28; // px around the blocks when they are shown from the start
const CALM = 500; // ms
const ROOM = 32; // px between blocks that make room
const NEAR = 20; // px between gaps that one can't aim at one by one
let lenient = false; // while saved blocks are put in: what was there is there, also when it doesn't fit any more

class Checker extends Blockly.ConnectionChecker {
  doTypeChecks(a, b) {
    return lenient || super.doTypeChecks(a, b);
  }
  // (The gap of "if" and the first one of "0 = 0" in it lie on each other. What is dropped there is meant for the 0, and not to throw the whole comparison out,
  // unless it is just what the outer gap is for.)
  doDragChecks(a, b, distance) {
    if (!super.doDragChecks(a, b, distance)) return false;
    if (b.type !== Blockly.ConnectionType.INPUT_VALUE) return true;
    const isMeant = b.getCheck() && a.getCheck()?.some((one) => b.getCheck().includes(one));
    return isMeant || !this.roomAtStart(a, b);
  }
  /** Whether what is in this gap has one for it right at its beginning, with nothing of the person's in it. */
  roomAtStart(a, gap) {
    const there = gap.targetBlock();
    if (!there || there.isShadow()) return false;
    const first = there.inputList.find((input) => input.connection)?.connection;
    if (first?.type !== Blockly.ConnectionType.INPUT_VALUE || Math.abs(first.x - gap.x) > NEAR || Math.abs(first.y - gap.y) > NEAR) return false;
    const inner = first.targetBlock();
    return ((!inner || inner.isShadow()) && this.doTypeChecks(a, first)) || this.roomAtStart(a, first);
  }
}
registry.register(registry.Type.CONNECTION_CHECKER, 'maker', Checker);
defineBlocks();
// (Blockly would push what lies close to a gap aside by a bit. Here blocks stay where they were put, see makeRoom.)
Blockly.BlockSvg.prototype.bumpNeighbours = () => {};
// From how far (px) a block goes to its place by itself, and how far it has to be pulled to leave it again: more than usual, for fingers.
Object.assign(Blockly.config, { snapRadius: 44, connectingSnapRadius: 60 });

const BODY = /^(DO|ELSE)\d*$/; // the gaps for blocks, and not for a value
/** Saved blocks with types that nobody knows would stop the rest from being shown. */
function knowAll(block, as = 'do') {
  if (!blockOf(block.type)) defineUnknown(block, as);
  for (const [name, { block: inner, shadow }] of Object.entries(block.inputs || {})) for (const one of [inner, shadow]) if (one) knowAll(one, BODY.test(name) ? 'do' : 'value');
  if (block.next?.block) knowAll(block.next.block);
}
const loading = (fn) => {
  lenient = true;
  Events.disable();
  try {
    return fn();
  } finally {
    Events.enable();
    lenient = false;
  }
};

/**
 * makeBoard(host, { narrow, dark, font, world }) -> what ../BlocksEditor.jsx works with.
 * world: what the blocks ask about the project, and how large their text is (world.js). onChange(blocks, { also }) is called once after each thing that was done; onSelect(id or null), onDrawer(id or null), onDrag(yes or no)
 */
export function makeBoard(host, { narrow, dark, font, world, onChange, onSelect, onDrawer, onDrag }) {
  const ws = Blockly.inject(host, {
    toolbox: toolbox(), renderer: 'maker', theme: themeFor({ dark, font }), plugins: { ...PLUGINS, connectionChecker: 'maker' },
    horizontalLayout: narrow, toolboxPosition: narrow ? 'end' : 'start',
    media: 'data:,', // (nothing is fetched: what it has there, sounds and small pictures, is not used)
    sounds: false, trashcan: false, comments: true, collapse: false, modalInputs: false,
    grid: { spacing: 22, length: 1, colour: 'var(--b-dots)', snap: false },
    move: { scrollbars: true, drag: true, wheel: true },
    zoom: { controls: false, wheel: true, pinch: true, startScale: world.size, minScale: 0.35, maxScale: 1.8, scaleSpeed: 1.15 },
  });
  ws.MAX_UNDO = 0; // (the way back is that of the whole module)
  setWorld(ws, world);
  fillDrawers(ws);
  let fresh = null; // the block that somebody was led to: that nothing is under it yet is no fault
  let lost = []; // blocks that could not be put in: they are kept as they are
  let last = ''; // what is there, as text, as it was told or put in
  let timer = 0;
  let moving = 0;
  let calm = performance.now() + CALM;
  let selected = null; // the block that was touched last
  let renames = []; // blocks of one's own that got another name: the other screens have to hear of it
  let memo = {};
  let was = new Map(); // where the blocks were, each with all that hangs on it

  function serialized() {
    const all = serialization.workspaces.save(ws);
    const tops = [...(all.blocks?.blocks || []).map((b) => ({ ...b, x: Math.round(b.x || 0), y: Math.round(b.y || 0) })), ...lost];
    const { blocks, ...rest } = all;
    return { ...rest, blocks: { languageVersion: 0, ...blocks, blocks: tops } };
  }
  const areas = () => new Map(ws.getTopBlocks(true).map((block) => [block.id, block.getBoundingRectangle()]));
  /** Blocks that grow push those under them down, where they would lie over them. */
  function makeRoom() {
    Blockly.renderManagement.triggerQueuedRenders(ws);
    const room = areas();
    for (const [id, area] of room) {
      const old = was.get(id);
      if (!old || (area.bottom <= old.bottom && area.right <= old.right)) continue;
      for (const [other, its] of room) {
        if (other === id || its.top < area.top || !area.intersects(its) || (was.get(other) && old.intersects(was.get(other)))) continue;
        const down = Math.round(area.bottom + ROOM - its.top);
        ws.getBlockById(other).moveBy(0, down);
        room.set(other, new Blockly.utils.Rect(its.top + down, its.bottom + down, its.left, its.right));
      }
    }
    was = areas();
  }
  function commit() {
    clearTimeout(timer);
    timer = 0;
    if (ws.isDragging()) return;
    makeRoom();
    let blocks = serialized();
    if (JSON.stringify(blocks) === last) return;
    // (A block of one's own that is given more now has more gaps where it is used.)
    world.tell(blocks);
    for (const type of ['run', 'result']) for (const block of ws.getBlocksByType(type)) GROWS.given.match(block);
    blocks = serialized();
    last = JSON.stringify(blocks);
    if (!narrow && !ws.getFlyout()?.isVisible()) stepBack();
    const done = renames;
    renames = [];
    onChange(blocks, { also: (project) => done.reduce((p, [from, to]) => renameCalls(p, world.name, from, to), project) });
  }
  const soon = () => (timer ||= setTimeout(commit, 0));

  ws.addChangeListener((e) => {
    if (e.type === Events.SELECTED) {
      if (e.newElementId && ws.getBlockById(e.newElementId)) selected = e.newElementId;
      if (e.newElementId && e.newElementId !== fresh) fresh = null;
      onSelect(ws.getBlockById(Blockly.getSelected()?.id) ? Blockly.getSelected().id : null);
    } else if (e.type === Events.CLICK && e.targetType === 'workspace') selected = null;
    else if (e.type === Events.TOOLBOX_ITEM_SELECT) {
      const drawer = ws.getToolbox()?.getSelectedItem()?.getId() || null;
      onDrawer(drawer);
      if (drawer && !narrow) stepAside();
    }
    else if (e.type === Events.BLOCK_DRAG) {
      onDrag(!!e.isStart);
      if (e.isStart) glide.end?.();
      else soon();
    }
    else if (e.type === Events.VIEWPORT_CHANGE) {
      // (The bars show only while something moves along them, and not because blocks were put in.)
      if (performance.now() < calm) return;
      host.parentElement?.classList.add('moves');
      clearTimeout(moving);
      moving = setTimeout(() => host.parentElement?.classList.remove('moves'), 900);
    }
    if (e.isUiEvent || e.type === Events.BLOCK_FIELD_INTERMEDIATE_CHANGE || e.type === Events.FINISHED_LOADING) return;
    soon();
  });

  Object.assign(world, {
    /** What is known of the values and the names in the blocks as they are now. */
    known() {
      const blocks = serialized();
      const key = JSON.stringify(blocks);
      if (memo.key !== key || memo.project !== world.project) memo = { key, project: world.project, read: readBlocks(blocks, { project: world.project, name: world.name }) };
      return memo.read;
    },
    functionRenamed(from, to) {
      for (const type of ['run', 'result']) for (const block of ws.getBlocksByType(type)) if (block.getFieldValue('NAME') === from) block.setFieldValue(to, 'NAME');
      renames.push([from, to]);
    },
    add,
    paste,
    twin,
    fit,
    tidy() {
      ws.cleanUp();
      toStart();
    },
  });

  /** Where a stack of this height has room: at x, from y on downwards. */
  function freeAt(x, y, width, height) {
    const others = [...areas().values()].sort((a, b) => a.top - b.top);
    for (const it of others) if (it.left < x + width && it.right > x && it.top < y + height + ROOM / 2 && it.bottom > y - ROOM / 2) y = it.bottom + ROOM;
    return Math.round(y);
  }
  /** A place that can be seen, as far left as there is one; otherwise under the others. */
  function spot(width = 200, height = 60) {
    const view = ws.getMetricsManager().getViewMetrics(true);
    const [left, top] = [Math.round(view.left + EDGE), Math.round(view.top + EDGE)];
    const columns = [...areas().values()].map((area) => Math.round(area.right + ROOM)).filter((x) => x > left).sort((a, b) => a - b);
    const x = [left, ...columns].find((at) => at + width <= view.left + view.width && freeAt(at, top, width, height) + height <= view.top + view.height) ?? left;
    return { x, y: freeAt(x, top, width, height) };
  }
  /** A new block: in the one that was touched last, as far as there is a gap for it, or under it; otherwise where there is room. */
  function add(state) {
    const after = selected && ws.getBlockById(selected);
    return putIn(() => {
      const block = serialization.blocks.append({ ...state, ...spot() }, ws, { recordUndo: true });
      let over = after;
      while (over?.outputConnection) over = over.getParent();
      if (block.previousConnection && over) (emptyBody(over) || over.nextConnection)?.connect(block.previousConnection);
      const gap = block.outputConnection && after && gapFor(after, world, block, (connection) => ws.connectionChecker.canConnect(connection, block.outputConnection, false));
      if (gap) {
        const before = gap.targetBlock(); // (only what the gap began with)
        gap.connect(block.outputConnection);
        if (before && !before.isDeadOrDying() && !before.isShadow()) before.dispose();
      }
      return block;
    });
  }
  /** What was copied, here or on another screen. */
  function paste(copied, place = spot()) {
    return putIn(() => Blockly.clipboard.paste(copied, ws, new Blockly.utils.Coordinate(place.x, place.y)));
  }
  /** The same once more, beside it or under it. */
  function twin(block) {
    const state = serialization.blocks.save(block, { addNextBlocks: false });
    const { width, height } = block.getHeightWidth();
    const view = ws.getMetricsManager().getViewMetrics(true);
    const root = block.getRootBlock().getBoundingRectangle();
    const beside = root.right + ROOM + width <= view.left + view.width;
    const x = Math.round(beside ? root.right + ROOM : root.left);
    return putIn(() => serialization.blocks.append({ ...state, x, y: freeAt(x, beside ? block.getRelativeToSurfaceXY().y : root.bottom + ROOM, width, height) }, ws, { recordUndo: true }));
  }
  function putIn(make) {
    Events.setGroup(true);
    let block;
    try {
      ws.hideChaff(false);
      block = make();
    } finally {
      Events.setGroup(false);
    }
    // (After a menu has given the focus back to where it was.)
    setTimeout(() => {
      if (!block || block.isDeadOrDying?.()) return;
      Blockly.getFocusManager().focusNode(block);
      if (block instanceof Blockly.BlockSvg) show(block);
    });
    return block;
  }
  const show = (block) => Blockly.renderManagement.finishQueuedRenders().then(() => block.isDeadOrDying() || ws.scrollBoundsIntoView(aboveBar(block.getBoundingRectangleWithoutChildren()), 24));
  /** The drawer that opened lies over the blocks: they go to its right, as far as they can be seen there. */
  function stepAside() {
    const flyout = ws.getFlyout();
    if (!flyout?.isVisible()) return;
    const view = ws.getMetricsManager().getViewMetrics(true);
    const seen = [...areas().values()].filter((it) => it.bottom > view.top && it.top < view.top + view.height && it.right > view.left && it.left < view.left + view.width);
    if (!seen.length) return;
    const wanted = view.left + (flyout.getWidth() + 24) / ws.scale - Math.min(...seen.map((it) => it.left));
    const room = view.left + view.width - 16 / ws.scale - Math.max(...seen.map((it) => it.right));
    const by = Math.min(wanted, room) * ws.scale;
    if (by > 8) glide(by);
  }
  /** And back, when what was put together there has become too wide. */
  function stepBack() {
    const view = ws.getMetricsManager().getViewMetrics(true);
    const box = ws.getBlocksBoundingBox();
    const by = Math.min(box.right + 16 / ws.scale - view.left - view.width, box.left - EDGE / ws.scale - view.left) * ws.scale;
    if (by > 8) glide(-by);
  }
  /** Move what is seen to the right, softly. */
  function glide(by) {
    glide.end?.();
    const [from, y, began] = [ws.scrollX, ws.scrollY, performance.now()];
    let frame = 0;
    const at = (part) => ws.scroll(from + by * (1 - (1 - part) ** 3), y);
    glide.end = () => {
      cancelAnimationFrame(frame);
      glide.end = null;
      at(1);
    };
    const go = (time) => {
      const part = Math.min(Math.max((time - began) / 200, 0), 1);
      if (part === 1 || ws.isDragging()) return glide.end();
      at(part);
      frame = requestAnimationFrame(go);
      return undefined;
    };
    calm = performance.now() + CALM;
    if (reduced()) glide.end();
    else frame = requestAnimationFrame(go);
  }
  /** What has to be seen also shows over the buttons in the corner. */
  const aboveBar = ({ top, bottom, left, right }) => new Blockly.utils.Rect(top, bottom + 72 / ws.scale, left, right);

  /** Put the saved blocks in. keep: what can be seen and what is selected stay as they are. */
  function load(saved, { keep = false, at } = {}) {
    clearTimeout(timer);
    timer = 0;
    const before = { x: ws.scrollX, y: ws.scrollY, selected: Blockly.getSelected()?.id };
    calm = performance.now() + CALM;
    ws.hideChaff(true);
    // (A block that has the focus would hand it on to one of those that go.)
    const inside = host.contains(document.activeElement);
    if (inside) Blockly.getFocusManager().focusNode(ws);
    loading(() => {
      ws.clear();
      lost = [];
      for (const block of topBlocks(saved)) {
        try {
          knowAll(block);
          serialization.blocks.append(block, ws);
        } catch (e) {
          console.warn(`These blocks can't be shown: ${e.message}`);
          lost.push(block);
        }
      }
      for (const comment of saved?.workspaceComments || []) serialization.workspaceComments.append(comment, ws);
    });
    last = JSON.stringify(serialized());
    Blockly.renderManagement.triggerQueuedRenders(ws);
    was = areas();
    ws.resizeContents();
    if (keep) ws.scroll(before.x, before.y);
    else if (at) {
      ws.setScale(at.scale);
      ws.scroll(at.x, at.y);
    } else toStart();
    const block = keep && before.selected && ws.getBlockById(before.selected);
    if (block && inside) Blockly.getFocusManager().focusNode(block);
    onSelect(block ? block.id : null);
  }
  function toStart() {
    const { left, top } = ws.getBlocksBoundingBox();
    ws.scroll(EDGE - left * ws.scale, EDGE - top * ws.scale);
  }
  function fit() {
    if (!ws.getTopBlocks(false).length) return;
    const { viewWidth, viewHeight } = ws.getMetrics();
    const box = ws.getBlocksBoundingBox();
    const scale = Math.min((viewWidth - 2 * EDGE) / (box.right - box.left), (viewHeight - 2 * EDGE - 40) / (box.bottom - box.top), world.size);
    ws.setScale(Math.max(scale, 0.35));
    toStart();
  }

  return {
    ws,
    load,
    fit,
    add,
    commit,
    /** Labels that are out of the project may be others now. */
    refresh() {
      for (const block of ws.getAllBlocks(false)) for (const field of block.getFields()) if (field instanceof Choice) field.refresh();
      if (ws.getFlyout()?.isVisible()) ws.getToolbox().refreshSelection();
    },
    /** The warning signs. What does nothing where it lies is paler, too. */
    mark(problems) {
      Events.disable();
      const said = new Map();
      for (const { block, text, level } of problems) if (level !== 'hint' || (block !== fresh && blockOf(ws.getBlockById(block)?.type)?.is !== 'value')) said.set(block, [...new Set([...(said.get(block) || []), text])]);
      for (const block of ws.getAllBlocks(false)) {
        const text = said.get(block.id)?.join('\n') ?? null;
        if ((block.getIcon(Blockly.icons.WarningIcon.TYPE)?.getText() || null) !== text) block.setWarningText(text);
        const loose = !block.getParent() && blockOf(block.type)?.is !== 'when';
        block.getSvgRoot().classList.toggle('loose', loose);
      }
      Events.enable();
    },
    reveal(id) {
      const block = ws.getBlockById(id);
      if (!block) return;
      fresh = id;
      Blockly.renderManagement.finishQueuedRenders().then(() => {
        if (block.isDeadOrDying()) return;
        const view = ws.getMetricsManager().getViewMetrics(true);
        const { left, right, top, bottom } = aboveBar(block.getBoundingRectangleWithoutChildren());
        if (left < view.left || top < view.top || bottom > view.top + view.height || (right > view.left + view.width && left > view.left + EDGE)) ws.centerOnBlock(id, true);
        Blockly.getFocusManager().focusNode(block);
        const root = block.getSvgRoot();
        root.classList.add('flash');
        setTimeout(() => root.classList.remove('flash'), 1600);
      });
    },
    zoom(way) {
      ws.zoomCenter(way);
    },
    selected: () => ws.getBlockById(Blockly.getSelected()?.id),
    theme: (look) => ws.setTheme(themeFor(look)),
    /** Open the drawer of a category, or of what is found for a text. */
    open(id, text) {
      const box = ws.getToolbox();
      const item = id && box.getToolboxItemById(id);
      if (id === SEARCH) world.search = text;
      if (item && item === box.getSelectedItem()) box.refreshSelection();
      else box.setSelectedItem(item || null);
    },
    at: () => ({ x: ws.scrollX, y: ws.scrollY, scale: ws.scale }),
    resize() {
      Blockly.svgResize(ws);
    },
    /** Another text size was chosen: what is at the corner stays there, also beside categories that take more room now. */
    sized(size) {
      const by = size / world.size;
      const [x, y] = [ws.scrollX * by, ws.scrollY * by];
      if (by === 1) return;
      world.size = size;
      Blockly.svgResize(ws);
      ws.setScale(ws.scale * by);
      ws.scroll(x, y);
    },
    dispose() {
      glide.end?.();
      Blockly.WidgetDiv.hide();
      commit();
      clearTimeout(timer);
      ws.dispose();
    },
  };
}
