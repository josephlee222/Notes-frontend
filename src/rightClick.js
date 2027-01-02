// A right click while a menu is open closes it, as on a computer, and the browser's own menu never lies over ours. For every menu and
// popover of MUI (look.js), also those in modules.
const OURS = '[role="menu"], [role="listbox"], [role="button"], button'; // (not the text in a popover, which can be copied)
const BROWSERS = 'input, textarea, [contenteditable]:not([contenteditable="false"]), a[href]'; // has Paste, or "Save link as"
const pressed = new WeakSet(); // those that were pressed in or beside since they opened
const beside = (e) => e.target.matches('.MuiBackdrop-root');

export const aroundMenus = {
  onPointerDownCapture: (e) => pressed.add(e.currentTarget),
  // The finger that held something until its menu came is let go over the menu, and for some browsers that is a click. (Clicks from the
  // keyboard and from scripts have no detail.)
  onClickCapture: (e) => {
    if (pressed.has(e.currentTarget) || !(beside(e) || e.detail)) return;
    pressed.add(e.currentTarget);
    e.preventDefault();
    e.stopPropagation();
  },
  onContextMenu: (e) => {
    if (beside(e) || (e.target.closest(OURS) && !e.target.closest(BROWSERS))) e.preventDefault();
    // (Not the right click that opened it: on Windows the browser asks for its menu as the button comes up. onClickCapture sees to that.)
    if (beside(e)) e.target.click();
  },
};
