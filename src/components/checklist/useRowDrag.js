import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { flipRows, scrollerOf } from '../../motion';
import { isEscape } from '../../keys';
import { useLatest } from '../../useLatest';
import { DEEPEST } from './model';

const SLACK = 5; // px a finger may slip on the handle and still only press it
const EDGE = 90; // px from the top and bottom of what is visible where a long list starts to scroll
const FASTEST = 0.9; // px a millisecond

// What can be seen of what scrolls: on phones the title bar and the toolbar lie over the page.
function visible(scroller) {
  if (scroller === document.scrollingElement) return { top: 56, bottom: (window.visualViewport?.height ?? window.innerHeight) - 56 };
  return scroller.getBoundingClientRect();
}

/** Scrolls as far as it takes to see a row. (scrollIntoView goes to where a sliding row starts from.) */
export function reveal(box, row) {
  const scroller = scrollerOf(box);
  const { top, bottom } = visible(scroller);
  const from = box.getBoundingClientRect().top + row.offsetTop;
  const over = Math.min(0, from - top - 8) || Math.max(0, from + row.offsetHeight - bottom + 8);
  if (over) scroller.scrollTop += over;
}

/**
 * Moving rows by their handle, with the mouse, a finger or a pen. The rows themselves stay where they are in the page
 * until the row is let go: the lifted ones follow the pointer and the others make room, all with transforms worked out
 * anew from the page as it is at that moment. So a long list can scroll under the finger, and someone else can change it.
 *
 * box: the list (a ref). It holds the rows, [data-item] with the key of their item, and an element .cl-slot that shows
 * where the lifted one would go. info(key) says, for the part of the list the item is shown in:
 * { rows: [{ key, level }] in the order on screen, count: how many it takes along, itself included }, or null when it is gone.
 * onDrop(key, after, level): it was let go below the row `after` (null: at the top), as an item of that level. It
 * changes the page before it returns.
 *
 * Returns { start(event, key) for pointerdown on a handle }.
 */
export function useRowDrag(box, info, onDrop) {
  const latest = useLatest({ info, onDrop });
  const drag = useRef(null);

  const api = useMemo(() => {
    const rowOf = (key) => box.current.querySelector(`[data-item="${key}"]`);

    // Where everything goes now. Called for every move, every step of scrolling, and when the list has changed.
    function draw() {
      const d = drag.current;
      const now = latest.current.info(d.key);
      const first = now && now.rows.findIndex((r) => r.key === d.key);
      const all = now?.rows.map((r) => ({ ...r, el: rowOf(r.key) }));
      if (!now || all.some((r) => !r.el)) return end(false); // taken out by someone else, or not to be changed any more
      const lifted = all.splice(first, now.count);
      const level = lifted[0].level;
      const from = lifted[0].el.offsetTop;
      const last = lifted[lifted.length - 1].el;
      const high = last.offsetTop + last.offsetHeight - from;
      const top = d.y - d.grab - box.current.getBoundingClientRect().top;
      // The rows above the place it would go to: those whose middle its top edge is past, with the list closed up behind it.
      const home = (r, i) => r.el.offsetTop - (i < first ? 0 : high);
      let n = 0;
      while (n < all.length && home(all[n], n) + all[n].el.offsetHeight / 2 < top) n++;
      const above = all[n - 1];
      const most = above ? above.level + 1 : 0;
      const least = all[n]?.level ?? 0;
      const wanted = level + Math.round((d.x - d.x0) / d.indent);
      const to = Math.max(least, Math.min(most, Math.max(DEEPEST, least), wanted));

      const move = (el, x, y) => {
        const value = x || y ? `translate(${x}px, ${y}px)` : '';
        if (el.style.transform !== value) el.style.transform = value;
      };
      all.forEach((r, i) => move(r.el, 0, i < n && i >= first ? -high : i >= n && i < first ? high : 0));
      for (const r of lifted) {
        r.el.dataset.lifted = '';
        move(r.el, (to - level) * d.indent, top - from);
      }
      const slot = box.current.querySelector('.cl-slot');
      slot.style.top = `${above ? home(above, n - 1) + above.el.offsetHeight : all[0] ? home(all[0], 0) : from}px`;
      slot.style.height = `${high}px`;
      slot.style.marginLeft = `${to * d.indent}px`;
      d.to = { after: above?.key ?? null, level: to, moved: n !== first || to !== level };
    }

    function lift() {
      const d = drag.current;
      const row = rowOf(d.key);
      d.on = true;
      d.grab = d.y0 - row.getBoundingClientRect().top;
      d.indent = parseFloat(getComputedStyle(box.current).getPropertyValue('--indent')) || 24;
      d.scroller = scrollerOf(box.current);
      box.current.dataset.flipOff = '';
      try {
        box.current.setPointerCapture(d.id); // on the list, which stays, whatever happens to the row
      } catch {
        /* the finger is up already */
      }
      draw();
      scroll(performance.now());
    }

    // Near the top or bottom of the screen the list scrolls, faster the nearer.
    function scroll(time) {
      const d = drag.current;
      if (!d?.on) return;
      const passed = Math.min(60, time - (d.time ?? time));
      d.time = time;
      const { top, bottom } = visible(d.scroller);
      const up = top + EDGE - d.y;
      const down = d.y - (bottom - EDGE);
      const by = up > 0 ? -Math.min(1, up / EDGE) : down > 0 ? Math.min(1, down / EDGE) : 0;
      if (by && d.moved) d.scroller.scrollTop += Math.trunc(by * FASTEST * passed) || Math.sign(by);
      if (d.scroller.scrollTop !== d.at) {
        d.at = d.scroller.scrollTop; // (also when a wheel turned it)
        draw();
      }
      if (drag.current) d.frame = requestAnimationFrame(scroll);
    }

    function clear() {
      delete box.current.dataset.flipOff;
      for (const el of box.current.querySelectorAll('[data-item]')) {
        delete el.dataset.lifted;
        el.style.transform = '';
      }
    }

    function end(drop) {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      cancelAnimationFrame(d.frame);
      for (const [type, on] of LISTEN) window.removeEventListener(type, on, true);
      if (!d.on || !box.current) return;
      flipRows(box.current, () => {
        clear();
        if (drop && d.to.moved) latest.current.onDrop(d.key, d.to.after, d.to.level);
      });
    }

    const mine = (e) => e.pointerId === drag.current?.id;
    const LISTEN = [
      ['pointermove', (e) => {
        const d = drag.current;
        if (!mine(e)) return;
        d.moved ||= d.on; // (not just by being lifted near an edge)
        [d.x, d.y] = [e.clientX, e.clientY];
        if (d.on) draw();
        else if (Math.hypot(d.x - d.x0, d.y - d.y0) > SLACK) lift();
      }],
      ['pointerup', (e) => mine(e) && end(true)],
      ['pointercancel', (e) => mine(e) && end(false)],
      ['keydown', (e) => {
        if (!drag.current.on) return;
        // The keyboard waits: only Escape does something, and only here.
        e.preventDefault();
        e.stopImmediatePropagation();
        if (isEscape(e)) end(false);
      }],
      ['blur', (e) => e.target === window && end(false)],
    ];

    return {
      start(e, key) {
        if (drag.current || e.button) return;
        drag.current = { id: e.pointerId, key, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
        for (const [type, on] of LISTEN) window.addEventListener(type, on, true);
      },
      changed: () => drag.current?.on && draw(),
      stop: () => end(false),
    };
  }, [box, latest]);

  // After the list was drawn: with someone else's changes, a dragged row has new places to go.
  useLayoutEffect(() => {
    api.changed();
  });
  useEffect(() => api.stop, [api]);
  return api;
}
