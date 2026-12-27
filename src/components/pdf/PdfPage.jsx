import { memo, useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';

const atOnce = (n, draw) => {
  draw();
  return () => {};
};

// One page drawn to a canvas. Its size on screen follows `width` at once (from `ratio`), and the
// sharp bitmap follows: it is drawn off screen and swapped in when ready, so changing the zoom
// never flashes a blank page; until then the old bitmap is stretched. With `draw` off (a page far
// from the screen) it keeps its size but no bitmap: a page of a phone is some 7 MB of pixels.
// `maxPixels` is the biggest bitmap it may get, `queue` says when it is its turn (see drawQueue).
export default memo(function PdfPage({ pdf, n, width, ratio = 1.294, draw = true, maxPixels = 16e6, queue = atOnce }) {
  const ref = useRef(null);
  const drawn = useRef({ width: 0 }); // the width the current bitmap was drawn for, and `max` if that limited it
  const [r, setR] = useState(ratio);

  useEffect(() => {
    if (!draw || (drawn.current.width === width && !(drawn.current.max < maxPixels))) return;
    let task;
    let alive = true;
    const drawPage = async () => {
      const page = await pdf.getPage(n);
      if (!alive) return;
      const base = page.getViewport({ scale: 1 });
      setR(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const sharp = (width / base.width) * dpr;
      const most = Math.sqrt(maxPixels / (base.width * base.height));
      const vp = page.getViewport({ scale: Math.min(sharp, most) });
      const off = document.createElement('canvas');
      off.width = Math.floor(vp.width);
      off.height = Math.floor(vp.height);
      try {
        task = page.render({ canvas: off, canvasContext: off.getContext('2d'), viewport: vp });
        await task.promise;
        const c = ref.current;
        if (!alive || !c) return;
        c.width = off.width;
        c.height = off.height;
        c.getContext('2d').drawImage(off, 0, 0);
        drawn.current = { width, max: most < sharp ? maxPixels : undefined };
      } finally {
        off.width = 0; // (browsers may keep the pixels until much later otherwise)
      }
    };
    // (Fails when it is stopped below, or for a page that can't be read: that one stays white.)
    const leave = queue(n, () => drawPage().catch(() => {}));
    return () => {
      alive = false;
      leave();
      task?.cancel();
    };
  }, [pdf, n, width, draw, maxPixels, queue]);

  useEffect(() => {
    if (!draw) return;
    const c = ref.current;
    return () => {
      c.width = 0;
      drawn.current = { width: 0 };
      // What pdf.js keeps to draw the page again (its pictures, above all).
      pdf.getPage(n).then((page) => page.cleanup(), () => {});
    };
  }, [pdf, n, draw]);

  return <canvas ref={ref} role="img" data-page={n} style={{ width, height: width * r, display: 'block', background: '#fff' }} aria-label={t('Page {n}', { n })} />;
});
