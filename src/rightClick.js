// A right click while a menu is open closes it, as on a computer, and the browser's own menu never lies over ours. For every menu and
// popover of MUI (look.js), also those in modules.
const pressed = new WeakSet(); // those that were pressed in or beside since they opened
const beside = (e) => e.target.matches('.MuiBackdrop-root');

export const aroundMenus = {
  onPointerDown: (e) => pressed.add(e.currentTarget),
  // (The finger that held something until its menu came is let go over the menu, and for some browsers that is a click.)
  onClickCapture: (e) => beside(e) && !pressed.has(e.currentTarget) && e.stopPropagation(),
  onContextMenu: (e) => {
    // (In a field the browser's menu has Paste, and in a text Copy.)
    if (beside(e) || (e.target.closest('[role="menu"], [role="listbox"]') && !e.target.closest('input, textarea'))) e.preventDefault();
    // (Not the right click that opened it: on Windows the browser asks for its menu as the button comes up. onClickCapture sees to that.)
    if (beside(e)) e.target.click();
  },
};
