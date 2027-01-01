const TRIES = [80, 300, 500]; // ms: dialogs and menus first try to give the cursor back themselves, a menu only once it has faded
const isFree = () => !document.activeElement || document.activeElement === document.body;
/**
 * Something in a list got another name or went away, and the cursor was on it: what is there now gets it, if nothing else has it. list: the ref of what it is in, its rows
 * marked with data-item="name" and the button after them with data-add; to: the name of a row, or its place when it is gone.
 */
export function focusBack(list, to) {
  const give = () => {
    if (!isFree()) return;
    const rows = [...(list.current?.querySelectorAll('[data-item], [data-add]') || [])];
    const row = rows.find((one) => one.dataset.item === to) || rows[typeof to === 'number' ? Math.min(Math.max(to, 0), rows.length - 1) : 0];
    (row?.matches('button') ? row : row?.querySelector('button'))?.focus();
  };
  TRIES.forEach((ms) => setTimeout(give, ms));
}
