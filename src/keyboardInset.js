// Keeps bottom bars (the note toolbar) above an on-screen keyboard.
//
// index.html asks for `interactive-widget=resizes-content`, so Chrome and Firefox on Android shrink the
// page when the keyboard opens and anything stuck to the bottom rides on top of it. Browsers that ignore
// that (Safari on iPhone and iPad) only shrink the visual viewport and leave the keyboard over the page,
// so here the covered height is published as `--kb-inset` for bottom bars to add to their offset, and how far they moved
// the page up to show the field as `--kb-top`, for windows that must stay in what is left (FullScreenDialog.jsx).
// Where the page was resized both stay 0. Written straight to the root style: no React renders.
let current = 0;
// Height (px) of the page an on-screen keyboard covers, where the browser didn't resize the page for it.
export const keyboardInset = () => current;

export function installKeyboardInset() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement.style;
  let frame = 0;
  const last = {};
  const put = (name, px) => {
    if (px === (last[name] || 0)) return;
    last[name] = px;
    if (px) root.setProperty(name, `${px}px`);
    else root.removeProperty(name);
  };
  const measure = () => {
    frame = 0;
    // Under ~80 px is browser chrome (toolbars) coming and going, not a keyboard.
    const covered = window.innerHeight - vv.height - vv.offsetTop;
    current = covered > 80 ? Math.round(covered) : 0;
    put('--kb-inset', current);
    put('--kb-top', window.innerHeight - vv.height > 80 ? Math.round(vv.offsetTop) : 0);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };
  vv.addEventListener('resize', schedule);
  vv.addEventListener('scroll', schedule);
}
