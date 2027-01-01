import { scrollerOf } from '../../motion';

// The pictures of a text as they are on the page: Picture.jsx says on each what it is of. The page is asked, not the note,
// so it is the same for the editor, a shared note and a preview, and the viewer knows where each has its place.
const TEXT = '.wysiwyg, .markdown';
const PICTURE = 'img[data-original]';

/** All pictures of the text that `from` is in (a picture, or what is around one), and which of them that is. */
export function picturesOf(from) {
  const one = from.matches(PICTURE) ? from : from.querySelector(PICTURE);
  const all = [...(one.closest(TEXT) || from).querySelectorAll(PICTURE)];
  return {
    start: all.indexOf(one),
    pictures: all.map((el) => {
      const size = el.dataset.size?.split(',').map(Number) || (el.naturalWidth ? [el.naturalWidth, el.naturalHeight] : null);
      return { el, src: el.dataset.original, copy: el.src, name: el.alt, size };
    }),
  };
}

/** Its picture on the page now. (Turning a phone can build the note anew, and somebody else may have taken it out.) */
export const onPage = ({ el, src }) => (el.isConnected ? el : [...document.querySelectorAll(PICTURE)].find((o) => o.dataset.original === src && o.closest(TEXT)));

/** Where it is on the screen, with its round corners; nothing when little of it is to be seen. */
export function placeOf(picture) {
  const el = onPage(picture);
  const box = el?.getBoundingClientRect();
  if (!box?.width) return null;
  const scroller = scrollerOf(el);
  const { top, bottom } = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
  const seen = Math.min(box.bottom, bottom) - Math.max(box.top, top);
  if (seen < Math.min(box.height, bottom - top) * 0.3) return null;
  return { left: box.left, top: box.top, width: box.width, height: box.height, round: parseFloat(getComputedStyle(el.parentElement).borderTopLeftRadius) || 0 };
}
