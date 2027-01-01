// Dragging things between lists, or along a row: cards between columns, a column along its board. With a mouse, press and move; on touch screens,
// press and hold first, so scrolling still works. The dragged thing follows the pointer as a copy while the others make room, and nothing changes until
// it is let go.
let drag = null;
let taken = null; // the last press: what is in something that can be dragged too has it first
/** Whether something is being dragged now. What is drawn anew meanwhile would take it out of the person's hand: wait until onDrop. */
export const dragging = () => !!drag;

const HOLD = 350;
const EDGE = 48; // near an edge of what scrolls, scroll
const speed = (pos, start, end) => (pos < start + EDGE ? -Math.min(10, Math.ceil((start + EDGE - pos) / 6)) : pos > end - EDGE ? Math.min(10, Math.ceil((pos - end + EDGE) / 6)) : 0);

/** What an element has room for, without its padding and its scroll bars. */
function insideOf(node, { left, top }) {
  const style = getComputedStyle(node);
  const pad = (side) => parseFloat(style[`padding${side}`]) || 0;
  const [x, y] = [left + node.clientLeft, top + node.clientTop];
  return { left: x + pad('Left'), right: x + node.clientWidth - pad('Right'), top: y + pad('Top'), bottom: y + node.clientHeight - pad('Bottom') };
}
// (A little beside what it is dragged in, or at its edge, still counts as in it: to scroll there, one goes right to the edge.)
const hold = (pos, box, inside, [start, end]) => (pos < box[start] - EDGE || pos > box[end] + EDGE ? pos : Math.max(inside[start] + 1, Math.min(pos, inside[end] - 1)));

/**
 * sortable({ root, item: 'li', list: 'ul', zone: 'section', onDrop(node, { list, at }) { … } }) listens for presses on `item`s inside `root`.
 *   item       CSS selector of what can be dragged; ignore: selector of parts that don't start a drag
 *   list       selector of the lists items live in. zone: of what is around each, when more than the list itself counts for it: hovering anywhere in it
 *              is hovering over its list
 *   axis       'y': items stack in several lists; 'x': one row of items
 *   gap        between items, in px
 *   scroller   element to scroll sideways near its edges (may be null). Near the top and the bottom a list that scrolls does so, or else the page
 *   canDrag(node), onTap(node, event), onHold(node, point): held without moving
 *   onDrop(node, { list, at, rect, was }): list is null when let go outside; rect: where the copy was; was: where the
 *              others were drawn, by node, and how tall the lists looked. Always called once a drag started; what it
 *              draws replaces the room that was made
 *
 * While something is dragged, root has the class `dragging`, its own place `placeholder`, the copy `ghost` and the zone it is over `drop`. A list it would
 * join gets --room (in px, for its bottom padding) and the one it leaves --less (for a negative margin), so what comes after the list moves along. The one it
 * is over also gets --at and --size: where the room is that was made, counted from the first thing in it, and how tall that is.
 */
export function sortable({ root, item, ignore = 'button, input, textarea, a, label', list, zone = list, axis = 'y', gap = 8, scroller = null, canDrag = () => true, onTap, onHold, onDrop }) {
  let over = false; // a drag or a long press just ended
  root.addEventListener('pointerdown', (ev) => {
    over = false;
    if (ev.button !== 0 || drag || !ev.isPrimary) return;
    const node = ev.target.closest(item);
    if (!node || !root.contains(node) || ev.target.closest(ignore) || taken === ev) return;
    taken = ev;
    press(ev, node);
  });
  // (A picture in it would be dragged by the browser, as a file.)
  root.addEventListener('dragstart', (e) => e.target.closest?.(item) && !e.target.closest(ignore) && e.preventDefault());
  // While something is dragged on a touch screen the page mustn't scroll. (Always there: Safari decides whether a touch
  // scrolls before a listener added on the way could stop it.)
  root.addEventListener('touchmove', (e) => drag && e.cancelable && e.preventDefault(), { passive: false });
  // Nor does letting go click what is under the finger by then (the menu a long press opened).
  root.addEventListener('touchend', (e) => over && e.cancelable && e.preventDefault(), { passive: false });

  function press(ev, node) {
    const touch = ev.pointerType !== 'mouse';
    const start = { x: ev.clientX, y: ev.clientY };
    let timer = 0;
    let moved = false;
    const begin = (x, y) => {
      if (!canDrag(node)) return false;
      const rect = node.getBoundingClientRect();
      const copy = node.cloneNode(true);
      copy.removeAttribute('id');
      copy.classList.add('ghost', 'sort-ghost');
      Object.assign(copy.style, { position: 'fixed', zIndex: 10, margin: 0, pointerEvents: 'none', width: `${rect.width}px`, height: `${rect.height}px`, left: `${rect.left}px`, top: `${rect.top}px` });
      document.body.append(copy);
      node.classList.add('placeholder');
      root.classList.add('dragging');
      // (Entrance animations would win over the transforms that make room.)
      root.querySelectorAll(item).forEach((n) => {
        n.getAnimations?.().forEach((a) => a.finish?.());
        n.style.transition = 'transform var(--notes-short) var(--notes-ease)';
      });
      try {
        node.setPointerCapture(ev.pointerId);
      } catch {
        /* the pointer is gone already */
      }
      drag = { node, copy, size: (axis === 'y' ? rect.height : rect.width) + gap, w: rect.width, h: rect.height, top: rect.top, dx: x - rect.left, dy: y - rect.top, x, y, list: undefined, at: 0, raf: 0, started: Date.now() };
      if (touch) navigator.vibrate?.(10);
      track(x, y);
      return true;
    };
    const onMove = (e) => {
      if (e.pointerId !== ev.pointerId) return;
      const far = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (far > 8) moved = true;
      if (drag) {
        e.preventDefault();
        track(e.clientX, e.clientY);
      } else if (touch) {
        if (far > 8) stop(); // a scroll, not a press
      } else if (far > 5 && !begin(e.clientX, e.clientY)) stop();
    };
    const onUp = (e) => {
      if (e.pointerId !== ev.pointerId) return;
      const d = drag;
      const up = e.type === 'pointerup';
      stop();
      if (!d) {
        if (up && !moved) onTap?.(node, e);
        return;
      }
      const held = touch && up && !moved;
      over = true;
      if (!touch) noClick();
      onDrop(node, { list: up && !held ? d.list || null : null, at: d.at, ...d.end });
      if (held) onHold?.(node, start);
    };
    const onKey = (e) => {
      if (!drag || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      const d = drag;
      stop();
      onDrop(node, { list: null, at: 0, ...d.end });
    };
    // Nor may the press open the browser's own menu. With a mouse a menu ends the press (Ctrl+click on a Mac).
    const noMenu = (e) => {
      if (touch) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (!drag) stop();
    };
    function stop() {
      clearTimeout(timer);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey, true);
      // (Android sends contextmenu after the finger is up in some browsers.)
      setTimeout(() => removeEventListener('contextmenu', noMenu, true), 50);
      if (!drag) return;
      cancelAnimationFrame(drag.raf);
      const lists = axis === 'y' ? [...root.querySelectorAll(list)] : [];
      drag.end = {
        rect: { left: drag.x - drag.dx, top: axis === 'x' ? drag.top : drag.y - drag.dy, width: drag.w, height: drag.h },
        was: new Map([
          ...[...root.querySelectorAll(item)].filter((n) => n !== node).map((n) => [n, n.getBoundingClientRect()]),
          ...lists.map((l) => [l, { height: l.offsetHeight + parseFloat(getComputedStyle(l).marginBottom) }]),
        ]),
      };
      lists.forEach((l) => ['--room', '--less', '--at', '--size'].forEach((name) => l.style.removeProperty(name)));
      drag.copy.remove();
      node.classList.remove('placeholder');
      root.classList.remove('dragging');
      root.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'));
      root.querySelectorAll(item).forEach((n) => (n.style.transform = n.style.transition = ''));
      if (scroller) scroller.style.scrollSnapType = '';
      drag = null;
    }
    addEventListener('pointermove', onMove, { passive: false });
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    addEventListener('keydown', onKey, true);
    addEventListener('contextmenu', noMenu, true);
    if (touch) {
      timer = setTimeout(() => {
        if (begin(start.x, start.y)) return;
        moved = over = true; // letting go isn't a tap any more
        onHold?.(node, start);
      }, HOLD);
    }
  }

  const itemsOf = (l) => [...l.querySelectorAll(item)].filter((n) => !n.hidden && n.offsetParent);

  /** The place of the dragged thing in a list: before the first one whose middle is past its own. Worked out from the
   *  layout without the dragged thing, not from where the others are drawn just now. */
  function placeAt(l) {
    const box = l.getBoundingClientRect();
    const items = itemsOf(l);
    // (offsetTop counts from the list, or from what the list itself is placed in.)
    const own = items[0]?.offsetParent === l;
    const middle = axis === 'y' ? drag.y - drag.dy + drag.h / 2 - box.top + l.scrollTop + (own ? 0 : l.offsetTop) : drag.x - drag.dx + drag.w / 2 - box.left + l.scrollLeft + (own ? 0 : l.offsetLeft);
    let before = 0; // what the dragged thing itself takes up
    let k = 0;
    for (const n of items) {
      const from = axis === 'y' ? n.offsetTop : n.offsetLeft;
      const size = axis === 'y' ? n.offsetHeight : n.offsetWidth;
      if (n === drag.node) before = drag.size;
      else if (middle < from - before + size / 2) return k;
      else k++;
    }
    return k;
  }

  /** Slide the others apart where it would land, and together where it came from. */
  function makeRoom() {
    for (const l of axis === 'x' ? [root] : root.querySelectorAll(list)) {
      const items = itemsOf(l);
      let shift = 0;
      let k = 0;
      let end = 0; // of the one before the room
      for (const n of items) {
        if (n === drag.node) {
          shift = -drag.size;
          continue;
        }
        if (k < drag.at) end = n.offsetTop - items[0].offsetTop + n.offsetHeight + gap + shift;
        const by = shift + (l === drag.list && k >= drag.at ? drag.size : 0);
        n.style.transform = by ? (axis === 'y' ? `translateY(${by}px)` : `translateX(${by}px)`) : '';
        k++;
      }
      if (axis === 'y') {
        const from = l.contains(drag.node);
        const size = items.some((n) => n !== drag.node) ? drag.size : drag.h; // (the only one has no gap beside it)
        l.style.setProperty('--room', `${l === drag.list && !from ? size : 0}px`);
        l.style.setProperty('--less', `${from && l !== drag.list ? -size : 0}px`);
        if (l !== drag.list) continue;
        l.style.setProperty('--at', `${end}px`);
        l.style.setProperty('--size', `${drag.h}px`);
      }
    }
  }

  function track(x, y) {
    drag.x = x;
    drag.y = y;
    Object.assign(drag.copy.style, { left: `${x - drag.dx}px`, top: axis === 'x' ? drag.copy.style.top : `${y - drag.dy}px` });
    const box = (scroller || root).getBoundingClientRect();
    const inside = insideOf(scroller || root, box);
    const held = (pos, room, edges) => hold(Math.max(0, Math.min(pos, room - 1)), box, inside, edges);
    const over = axis === 'x' ? root : document.elementFromPoint(held(x, innerWidth, ['left', 'right']), held(y, innerHeight, ['top', 'bottom']))?.closest(zone);
    const l = axis === 'x' ? root : over && root.contains(over) ? (over.matches(list) ? over : over.querySelector(list)) : null;
    const at = l ? placeAt(l) : 0;
    if (l !== drag.list || at !== drag.at) {
      if (l !== drag.list && axis === 'y') {
        root.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'));
        over?.classList.add('drop');
      }
      Object.assign(drag, { list: l, at });
      makeRoom();
    }
    cancelAnimationFrame(drag.raf);
    const area = l && axis === 'y' ? l.getBoundingClientRect() : null;
    const side = scroller ? speed(x, box.left, box.right) : 0;
    const down = area && l.scrollHeight > l.clientHeight ? speed(y, area.top, area.bottom) : 0;
    const page = axis === 'y' && !down ? pageBy(speed(y, 0, innerHeight)) : 0;
    if (scroller) scroller.style.scrollSnapType = 'none';
    if (side || down || page) {
      drag.raf = requestAnimationFrame(() => {
        if (!drag) return;
        if (scroller) scroller.scrollLeft += side;
        if (down) l.scrollTop += down;
        if (page) document.scrollingElement.scrollTop += page;
        track(drag.x, drag.y);
      });
    }
  }
}
/** Letting go of what was dragged with a mouse is no click on what is there. */
function noClick() {
  const stop = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  addEventListener('click', stop, true);
  setTimeout(() => removeEventListener('click', stop, true), 50);
}
/** As far as the page can still go that way. */
function pageBy(by) {
  const { scrollTop = 0, clientHeight = 0, scrollHeight = 0 } = document.scrollingElement || {};
  return by < 0 ? Math.max(by, -scrollTop) : Math.min(by, Math.max(scrollHeight - clientHeight - Math.ceil(scrollTop), 0));
}
