import { useEffect } from 'react';

// Inline maths that is wider than the note (one long formula with nowhere to break) would push the
// whole page sideways. Such formulas get the `katex--wide` class, which turns them into a box that
// scrolls sideways (styled by the reading view and the editor). Only the wide ones: a scroll box
// sits a couple of pixels off the text baseline, which is fine for a formula that fills its line but
// not for `$x$` in a sentence.
const WIDE = 'katex--wide';

function check(root) {
  const box = root.getBoundingClientRect();
  for (const el of root.querySelectorAll('.katex')) {
    if (el.closest('.katex-display, .math-node--block')) continue;
    // A wide one stays wide while its content still overflows; a normal one becomes wide when it
    // sticks out of the note.
    const wide = el.classList.contains(WIDE)
      ? el.scrollWidth > el.clientWidth + 1
      : (() => {
          const r = el.getBoundingClientRect();
          return r.right > box.right + 1 || r.left < box.left - 1;
        })();
    el.classList.toggle(WIDE, wide);
  }
}

// Watches `ref.current` while `enabled`: after its content changes and when it's resized.
export function useWideMath(ref, enabled = true) {
  useEffect(() => {
    const root = ref.current;
    if (!enabled || !root || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        check(root);
      });
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(root);
    // KaTeX arrives a moment after the text (it's loaded on demand), so watch for it.
    const mo = new MutationObserver(schedule);
    mo.observe(root, { childList: true, subtree: true });
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
    };
  }, [ref, enabled]);
}

export const wideMathSx = {
  '& .katex--wide': { display: 'inline-block', maxWidth: '100%', overflowX: 'auto', overflowY: 'hidden', verticalAlign: 'bottom' },
};
