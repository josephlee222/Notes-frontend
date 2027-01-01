// The line that says something isn't saved, or can't be read, for as long as that is so.
import { el } from './elements.js';

/** const notice = makeNotice(); root.append(notice.el); notice.show(store.error ? trouble(store.error) : ''). It is on the page from the start, or screen readers wouldn't
 *  read what comes into it; and it is read out once, not each time the page is drawn. show() gives whether that was something new. */
export function makeNotice() {
  const node = el('div', { class: 'notice', role: 'status' });
  return {
    el: node,
    show(text = '') {
      if (node.textContent === text) return false;
      node.replaceChildren(...(text ? [el('p', null, text)] : []));
      return true;
    },
  };
}
