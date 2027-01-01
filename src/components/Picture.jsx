import { useCallback } from 'react';
import { rememberSize } from '../media';
import './picture.css';

const INSTANT_MS = 80;
const mountedAt = new WeakMap(); // <img> -> when it was put on the page

// A picture that keeps its space before it loads, so nothing around it moves when it arrives.
//
//   size      [w, h(, 1)] from imageSize(): w x h pixels, or with a third item only the shape.
//   fit       'intrinsic': shown at its own width up to maxWidth (and the column), like a plain <img>.
//             'cover':     fills the width of its container in the picture's shape (or fallbackRatio
//                          when unknown); style can cap the height, and the picture is cropped to fit.
//   original  the picture's own URL when src is a resized copy, so what is learned is filed under it.
//             (Both that and the size are on the <img> too, for the picture viewer: images/pictures.js.)
// Any other props go to the <img>. Give it key={src} where the same spot can show another picture.
export default function Picture({ src, original = src, size, fit = 'intrinsic', maxWidth = Infinity, fallbackRatio = 4 / 3, className = '', style, ...img }) {
  let box = null;
  if (fit === 'cover') {
    box = { width: '100%', aspectRatio: size ? `${size[0]} / ${size[1]}` : String(fallbackRatio) };
  } else if (size) {
    // A resized copy is served at most maxWidth wide. A shape-only size still pins the width when the
    // copy is that wide anyway.
    const w = size[2] && size[0] < maxWidth ? null : Math.min(size[0], maxWidth);
    if (w) box = { width: w, aspectRatio: `${size[0]} / ${size[1]}` };
  }

  const done = useCallback(
    (el, learn) => {
      if (!el || el.dataset.loaded != null) return;
      // Pictures that arrive straight from memory (some engines still report those a moment later,
      // e.g. Firefox) appear at once too: a fade there would read as a flicker.
      if (performance.now() - (mountedAt.get(el) ?? -Infinity) < INSTANT_MS) el.classList.add('pic-instant');
      el.dataset.loaded = '';
      el.parentElement.dataset.loaded = '';
      if (learn && el.naturalWidth) rememberSize(original, el.naturalWidth, el.naturalHeight, el.currentSrc || el.src);
    },
    [original],
  );
  // Already in the cache: show it straight away, without the fade.
  const ref = useCallback(
    (el) => {
      if (!el) return;
      mountedAt.set(el, performance.now());
      if (el.complete && el.naturalWidth) done(el, !size || size[2]);
    },
    [done, size],
  );

  return (
    <span className={`pic ${box ? '' : 'pic--auto '}${className}`} style={box ? { ...box, ...style } : style}>
      <img
        ref={ref}
        src={src}
        data-original={original}
        data-size={size}
        loading="lazy"
        decoding="async"
        {...img}
        onLoad={(e) => done(e.currentTarget, !size || size[2])}
        onError={(e) => done(e.currentTarget, false)}
      />
    </span>
  );
}
