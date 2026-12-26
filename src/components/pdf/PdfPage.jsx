import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';

// Biggest bitmap a page may get (pixels). Keeps memory sane at high zoom on big screens.
const MAX_PIXELS = 16e6;

// One page drawn to a canvas. Its size on screen follows `width` at once (from `ratio`), and the
// sharp bitmap follows: it is drawn off screen and swapped in when ready, so changing the zoom
// never flashes a blank page; until then the old bitmap is stretched. With `lazy`, a page is only
// drawn while it is near the screen, and redrawn at a new zoom when it comes back.
export default function PdfPage({ pdf, n, width, ratio = 1.294, lazy = false }) {
  const ref = useRef(null);
  const drawn = useRef(0); // width the current bitmap was drawn for
  const [near, setNear] = useState(!lazy);
  const [r, setR] = useState(ratio);
  // A new measured ratio replaces the current one (adjusted while rendering, not in an effect).
  const [seenRatio, setSeenRatio] = useState(ratio);
  if (seenRatio !== ratio) {
    setSeenRatio(ratio);
    setR(ratio);
  }

  useEffect(() => {
    if (!lazy || !ref.current) return;
    const io = new IntersectionObserver((es) => setNear(es[es.length - 1].isIntersecting), { rootMargin: '600px 200px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [lazy]);

  useEffect(() => {
    if (!near || drawn.current === width) return;
    let task;
    let alive = true;
    pdf.getPage(n).then((page) => {
      if (!alive || !ref.current) return;
      const base = page.getViewport({ scale: 1 });
      setR(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const scale = Math.min((width / base.width) * dpr, Math.sqrt(MAX_PIXELS / (base.width * base.height)));
      const vp = page.getViewport({ scale });
      const off = document.createElement('canvas');
      off.width = Math.floor(vp.width);
      off.height = Math.floor(vp.height);
      task = page.render({ canvas: off, canvasContext: off.getContext('2d'), viewport: vp });
      task.promise.then(
        () => {
          const c = ref.current;
          if (!alive || !c) return;
          c.width = off.width;
          c.height = off.height;
          c.getContext('2d').drawImage(off, 0, 0);
          drawn.current = width;
        },
        () => {},
      );
    });
    return () => {
      alive = false;
      task?.cancel();
    };
  }, [pdf, n, width, near]);

  return <canvas ref={ref} data-page={n} style={{ width, height: width * r, display: 'block', background: '#fff' }} aria-label={t('Page {n}', { n })} />;
}
