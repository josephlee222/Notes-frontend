// What blocks are taken from: the categories at the side (or as chips at the bottom of a phone), and the drawer that opens with the blocks of one.
import * as Blockly from 'blockly/core';
import { reduced, t } from 'notes-kit/react';
import { CATEGORIES } from '../catalogue.js';
import { contentsOf, searched } from '../toolbox.js';
import { opens } from './fields.js';
import { worldOf } from './world.js';

const { registry, Toolbox, ToolboxCategory, VerticalFlyout } = Blockly;
export const SEARCH = 'search';
const GAP = { block: 14, label: 10, button: 18 };
Object.assign(Blockly.FlyoutButton, { TEXT_MARGIN_X: 16, TEXT_MARGIN_Y: 8, BORDER_RADIUS: 17 });
Blockly.Scrollbar.scrollbarThickness = 12;
const EDGE = 16; // around the blocks in a drawer
const WIDE = 520; // the most a drawer takes, in text of the usual size: longer blocks go on behind its edge until they are taken out

/** A category, with a dot in its colour. */
class Category extends ToolboxCategory {
  addColourBorder_(color) {
    this.rowDiv_.style.setProperty('--dot', color);
    this.rowDiv_.style.setProperty('--color', this.workspace_.getTheme().blockStyles[this.toolboxItemDef_.categorystyle]?.colourPrimary || color);
    this.rowDiv_.style.paddingLeft = '';
  }
  setSelected(on) {
    this.rowDiv_.classList.toggle('blocklyToolboxSelected', on);
    this.htmlDiv_.setAttribute('aria-selected', on);
  }
  onNodeFocus() {
    if (!this.parentToolbox_.mouseDown) super.onNodeFocus();
  }
}
/** What was found: it has no row of its own, the search field is its row. */
class Found extends Category {
  createDom_() {
    super.createDom_().hidden = true;
    return this.htmlDiv_;
  }
}

class Chest extends Toolbox {
  attachEvents_(container, contents) {
    super.attachEvents_(container, contents);
    if (!this.isHorizontal()) return;
    // (The chips can be pushed along with a finger, so one is only picked when it is let go.)
    Blockly.browserEvents.unbind(this.boundEvents_.shift());
    container.addEventListener('mousedown', () => (this.mouseDown = true));
    container.addEventListener('click', (e) => {
      this.mouseDown = false;
      const item = this.getToolboxItemById(e.target.id);
      if (!item?.isSelectable()) return;
      this.workspace_.hideChaff(true);
      this.setSelectedItem(item === this.getSelectedItem() ? null : item);
      item.getDiv()?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    });
  }
}

class Drawer extends VerticalFlyout {
  get narrow() {
    return this.targetWorkspace.horizontalLayout;
  }
  get size() {
    return worldOf(this.targetWorkspace)?.size ?? 1;
  }
  getFlyoutScale() {
    return this.scale || 0.92 * this.size;
  }
  /** One under the other, but what is short (data) side by side. */
  layout_(items) {
    const longest = Math.max(1, ...items.map((item) => item.getElement().getBoundingRectangle().getWidth()));
    // (On a phone everything is a bit smaller where long blocks wouldn't fit beside it.)
    if (this.narrow) this.scale = Math.min(0.9 * this.size, Math.max(0.78, (this.targetWorkspace.getMetrics().viewWidth - 2 * EDGE) / longest));
    const scale = (this.workspace_.scale = this.getFlyoutScale());
    const edge = EDGE / scale;
    const room = (this.narrow ? this.targetWorkspace.getMetrics().viewWidth : 340 * this.size) / scale - edge;
    let [x, y, tall, last] = [edge, edge, 0, ''];
    for (const item of items) {
      const element = item.getElement();
      const box = element.getBoundingRectangle();
      if (item.getType() === 'sep') continue;
      const type = ['data', 'name'].includes(element.type) ? 'data' : item.getType();
      const beside = last === 'data' && (type === 'data' || type === 'button') && x + box.getWidth() <= room;
      if (!beside && last) [x, y, tall] = [edge, y + tall + (GAP[type === 'label' ? 'button' : last] || GAP.block), 0];
      element.moveBy(x - box.left, y - box.top);
      x += box.getWidth() + 8;
      tall = Math.max(tall, box.getHeight());
      last = type;
    }
    this.tall = (y + tall + edge) * scale;
  }
  reflowInternal_() {
    const { scale } = this.workspace_;
    const view = this.targetWorkspace.getMetrics();
    const widest = Math.max(0, ...this.getContents().filter((i) => i.getType() !== 'sep').map((i) => i.getElement().getBoundingRectangle().right));
    this.width_ = this.narrow ? view.viewWidth : Math.round(Math.min(Math.max(widest * scale + EDGE + 6, 240), WIDE * this.size, view.viewWidth * 0.85));
    this.position();
    this.targetWorkspace.recordDragTargets();
  }
  position() {
    if (!this.isVisible() || !this.targetWorkspace.isVisible()) return;
    const view = this.targetWorkspace.getMetrics();
    this.height_ = this.narrow ? Math.round(Math.min(this.tall || 0, Math.max(view.viewHeight * 0.66, Math.min(220, view.viewHeight - 12)))) : view.viewHeight;
    const [w, h, r] = [this.getWidth(), this.height_, 20];
    this.svgBackground_.setAttribute('d', this.narrow ? `M0 ${r}a${r} ${r} 0 0 1 ${r} ${-r}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h}H0z` : `M0 0h${w}v${h}H0z`);
    this.positionAt_(w, h, this.narrow ? 0 : this.getX(), this.narrow ? view.viewHeight - h : 0);
  }
  show(what) {
    const closed = !this.isVisible();
    super.show(what);
    this.scrollToStart();
    if (closed && !reduced()) this.svgGroup_.animate([{ opacity: 0, translate: this.narrow ? '0 24px' : '-16px 0' }, { opacity: 1, translate: '0 0' }], { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  }
}

registry.register(registry.Type.TOOLBOX_ITEM, 'maker', Category);
registry.register(registry.Type.TOOLBOX_ITEM, 'found', Found);
registry.register(registry.Type.TOOLBOX, 'maker', Chest);
registry.register(registry.Type.FLYOUTS_VERTICAL_TOOLBOX, 'maker', Drawer);
registry.register(registry.Type.FLYOUTS_HORIZONTAL_TOOLBOX, 'maker', Drawer);
export const PLUGINS = { toolbox: 'maker', flyoutsVerticalToolbox: 'maker', flyoutsHorizontalToolbox: 'maker' };

export const toolbox = () => ({
  kind: 'categoryToolbox',
  contents: [...CATEGORIES.map(({ id, name }) => ({ kind: 'maker', toolboxitemid: id, name: t(name), categorystyle: id, custom: id })), { kind: 'found', toolboxitemid: SEARCH, name: t('Search'), custom: SEARCH }],
});

const asItem = (item) => (item.kind === 'label' ? { ...item, 'web-class': 'group' } : item.kind === 'button' ? { kind: 'button', text: `+  ${item.text}`, callbackKey: item.does } : item);
/** Tell a workspace what is in its drawers: asked each time that one opens, out of the project as it is then. */
export function fillDrawers(workspace) {
  const at = () => {
    const { project, name, known } = worldOf(workspace);
    return { project, name, names: [...new Set([...known().reach.values()].flat().map((one) => one.name))] };
  };
  for (const { id, name } of CATEGORIES) workspace.registerToolboxCategoryCallback(id, () => [{ kind: 'label', text: t(name), 'web-class': 'title' }, ...contentsOf(id, at()).map(asItem)]);
  workspace.registerToolboxCategoryCallback(SEARCH, () => {
    const found = searched(worldOf(workspace).search || '', at());
    return [{ kind: 'label', text: found.length ? t('Results') : t('No blocks found'), 'web-class': 'title' }, ...found.map(asItem)];
  });
  workspace.registerButtonCallback('newData', () => opens(() => worldOf(workspace).newData()));
}

// A finger that goes up or down over the blocks in a drawer pushes them along; to the side, or after a moment's rest, it takes one out. A mouse always takes one.
const { Gesture } = Blockly;
const RESTS = 220; // ms
const started = Gesture.prototype.doStart;
Gesture.prototype.doStart = function doStart(e) {
  this.began = e.timeStamp;
  return started.call(this, e);
};
const dragging = Gesture.prototype.updateIsDragging;
Gesture.prototype.updateIsDragging = function updateIsDragging(e) {
  const { x, y } = this.currentDragDeltaXY;
  if (!this.flyout?.isScrollable() || e.pointerType === 'mouse' || Math.abs(x) > Math.abs(y) || e.timeStamp - this.began > RESTS) return dragging.call(this, e);
  this.calledUpdateIsDragging = true;
  return this.updateIsDraggingWorkspace();
};
// One that is only pressed goes where it fits in best.
Gesture.prototype.doBlockClick = (function instead(before) {
  return function doBlockClick() {
    const world = worldOf(this.creatorWorkspace);
    if (!this.flyout || !world?.add) return before.call(this);
    world.add(Blockly.serialization.blocks.save(this.targetBlock));
    return undefined;
  };
})(Gesture.prototype.doBlockClick);
