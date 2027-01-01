// The menus of a block and of the place between them, as menus of the app, and the keys that would be in the way.
import * as Blockly from 'blockly/core';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import ContentPasteOutlined from '@mui/icons-material/ContentPasteOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import FitScreenOutlined from '@mui/icons-material/FitScreenOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import LibraryAddOutlined from '@mui/icons-material/LibraryAddOutlined';
import ModeCommentOutlined from '@mui/icons-material/ModeCommentOutlined';
import ToggleOffOutlined from '@mui/icons-material/ToggleOffOutlined';
import ToggleOnOutlined from '@mui/icons-material/ToggleOnOutlined';
import ViewAgendaOutlined from '@mui/icons-material/ViewAgendaOutlined';
import { openMenu, t, tn } from 'notes-kit/react';
import { blockOf } from '../catalogue.js';
import { Line, opens, together } from './fields.js';
import { worldAt, worldOf } from './world.js';

const { BlockSvg, clipboard, ShortcutItems, ShortcutRegistry, WorkspaceSvg } = Blockly;
const OFF = Blockly.constants?.MANUALLY_DISABLED || 'MANUALLY_DISABLED';

/** A place on the screen, for a menu. */
const placeOf = (x, y) => ({ nodeType: 1, getBoundingClientRect: () => new DOMRect(x, y, 0, 0) });
/** A menu that opens under a finger: letting go is no press on what lies there then. */
function holding(e) {
  if (!e.pointerType || e.pointerType === 'mouse') return;
  const over = new AbortController();
  addEventListener('touchend', (end) => (end.preventDefault(), over.abort()), { capture: true, passive: false, signal: over.signal });
  addEventListener('touchstart', () => over.abort(), { capture: true, signal: over.signal });
}
const whereOf = (e, otherwise) => (typeof e.clientX === 'number' ? placeOf(e.clientX, e.clientY) : otherwise());

/** The block and what is in it, without those under it. */
const sizeOf = (block) => block.getDescendants(false).filter((one) => !one.isShadow()).length - (block.getNextBlock()?.getDescendants(false).filter((one) => !one.isShadow()).length || 0);
export const removeBlock = (block) => together(() => block.checkAndDelete());

function menuOf(block) {
  const world = worldAt(block);
  const words = [...block.getFields()].find((field) => field instanceof Line && ['words', 'text'].includes(field.arg.write)) || [...block.inputList].map((input) => input.connection?.targetBlock()).flatMap((inner) => (inner?.isShadow() ? [...inner.getFields()] : [])).find((field) => field instanceof Line && field.arg.write === 'words');
  const comment = block.getCommentText();
  const isOff = block.hasDisabledReason(OFF);
  const many = sizeOf(block);
  return [
    { label: t('Duplicate'), icon: LibraryAddOutlined, onPick: () => world.twin(block) },
    { label: t('Copy'), icon: ContentCopyOutlined, onPick: () => clipboard.copy(block) },
    words && { label: t('Write in a window…'), icon: EditNoteOutlined, onPick: () => world.write(words) },
    { label: comment === null ? t('Write a comment') : t('Change the comment'), icon: ModeCommentOutlined, onPick: () => world.comment(block) },
    !block.outputConnection && { label: isOff ? t('Switch on again') : t('Switch off'), icon: isOff ? ToggleOnOutlined : ToggleOffOutlined, onPick: () => together(() => block.setDisabledReason(!isOff, OFF)) },
    blockOf(block.type)?.guide && { label: t('What is this?'), icon: HelpOutlineOutlined, onPick: () => world.guide(blockOf(block.type).guide) },
    { divider: true },
    { label: many > 1 ? tn(many, 'Delete {n} block', 'Delete {n} blocks') : t('Delete'), icon: DeleteOutlined, danger: true, onPick: () => removeBlock(block) },
  ];
}

BlockSvg.prototype.showContextMenu = function showContextMenu(e) {
  if (this.isInFlyout) return undefined;
  // (A number that stands in a block belongs to it.)
  const real = this.isShadow() && this.getParent();
  if (real) return real.showContextMenu(e);
  Blockly.Tooltip.hide();
  holding(e);
  return openMenu(whereOf(e, () => this.getSvgRoot()), menuOf(this), { label: t('What to do with the block') });
};
WorkspaceSvg.prototype.showContextMenu = function showContextMenu(e) {
  const world = worldOf(this);
  if (this.isFlyout || !world) return;
  const copied = clipboard.getLastCopiedData();
  const at = typeof e.clientX === 'number' ? Blockly.utils.svgMath.screenToWsCoordinates(this, new Blockly.utils.Coordinate(e.clientX, e.clientY)) : undefined;
  const some = this.getTopBlocks(false).length > 0;
  holding(e);
  openMenu(
    whereOf(e, () => this.getInjectionDiv()),
    [
      { label: t('Paste'), icon: ContentPasteOutlined, disabled: !copied, onPick: () => world.paste(copied, at) },
      { label: t('Tidy up'), icon: ViewAgendaOutlined, disabled: !some, onPick: () => together(() => world.tidy()) },
      { label: t('Show all blocks'), icon: FitScreenOutlined, disabled: !some, onPick: () => world.fit() },
    ],
    { label: t('What to do here') },
  );
};

// Undo is that of the whole module: the page hears the keys. What goes to the blocks is theirs.
const { names } = ShortcutItems;
for (const name of [names.UNDO, names.REDO]) ShortcutRegistry.registry.unregister(name);
// (Also one that nobody meant: C alone would put all blocks in order.)
ShortcutRegistry.registry.unregister(names.CLEANUP);

// (Blockly puts what was copied back where it was copied. Here it may go to another screen, which has blocks of its own.)
const paste = ShortcutRegistry.registry.getRegistry()[names.PASTE];
ShortcutRegistry.registry.unregister(names.PASTE);
ShortcutRegistry.registry.register({
  ...paste,
  preconditionFn: (workspace) => !!clipboard.getLastCopiedData() && !workspace.isReadOnly() && !workspace.isDragging() && !Blockly.getFocusManager().ephemeralFocusTaken(),
  callback: (workspace) => !!worldOf(workspace)?.paste(clipboard.getLastCopiedData()),
});

// The signs on a block open what the rest of the maker opens, and not a bubble between the blocks.
const { CommentIcon, WarningIcon } = Blockly.icons;
const asIcon = CommentIcon.prototype.initView;
CommentIcon.prototype.initView = function initView(listener) {
  const made = !this.svgRoot;
  asIcon.call(this, listener);
  // (a small bubble, where Blockly has a question mark)
  if (made) this.svgRoot.replaceChildren(Blockly.utils.dom.createSvgElement('path', { class: 'blocklyIconShape', d: 'M3 2h10a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H8l-3.5 3v-3H3a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z' }));
};
CommentIcon.prototype.onClick = function onClick() {
  opens(() => worldAt(this.sourceBlock).comment(this.sourceBlock));
};
CommentIcon.prototype.setBubbleVisible = async () => {};
WarningIcon.prototype.onClick = function onClick() {
  opens(() => worldAt(this.sourceBlock).said(this.svgRoot, this.getText()));
};
WarningIcon.prototype.setBubbleVisible = async () => {};
