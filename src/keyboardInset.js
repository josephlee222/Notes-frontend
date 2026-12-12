// Keeps bottom bars (the note toolbar) above an on-screen keyboard.
//
// index.html asks for `interactive-widget=resizes-content`, so Chrome and Firefox on Android shrink the
// page when the keyboard opens and anything stuck to the bottom rides on top of it. Browsers that ignore
// that (Safari on iPhone and iPad) only shrink the visual viewport and leave the keyboard over the page,
// so here the covered height is published as `--kb-inset` for bottom bars to add to their offset.
// Where the page was resized it stays 0. Written straight to the root style: no React renders.
let current = 0;
// Height (px) of the page an on-screen keyboard covers, where the browser didn't resize the page for it.
export const keyboardInset = () => current;

export function installKeyboardInset() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement.style;
  let frame = 0;
  let last = -1;
  const measure = () => {
    frame = 0;
    // Under ~80 px is browser chrome (toolbars) coming and going, not a keyboard.
    const covered = window.innerHeight - vv.height - vv.offsetTop;
    const inset = covered > 80 ? Math.round(covered) : 0;
    if (inset === last) return;
    last = inset;
    current = inset;
    if (inset) root.setProperty('--kb-inset', `${inset}px`);
    else root.removeProperty('--kb-inset');
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };
  vv.addEventListener('resize', schedule);
  vv.addEventListener('scroll', schedule);
}
