import { isEscape } from '../keys';

/**
 * A native date picker (Android shows its Material calendar) opened from a button, chip or menu. near: the element it is
 * for, which computers open it next to and which has the focus afterwards. onPick gets the date as 2026-12-26, or null
 * when it was cleared.
 */
export function pickDate(initial, onPick, near = document.activeElement) {
  const r = near?.getBoundingClientRect();
  const input = document.createElement('input');
  input.type = 'date';
  input.value = initial || '';
  input.style.cssText = `position:fixed;left:${r ? `${r.left}px` : '50%'};top:${r ? `${r.bottom}px` : '50%'};opacity:0;width:1px;height:1px;`;
  document.body.appendChild(input);
  const done = () =>
    setTimeout(() => {
      const mine = document.activeElement === input;
      input.remove();
      if (mine) near.focus({ preventScroll: true });
    });
  input.addEventListener('change', () => {
    onPick(input.value || null);
    done();
  });
  input.addEventListener('keydown', (e) => {
    if (!isEscape(e)) return;
    e.stopPropagation();
    done();
  });
  input.addEventListener('blur', done);
  input.focus();
  try {
    input.showPicker();
  } catch {
    input.click();
  }
}
