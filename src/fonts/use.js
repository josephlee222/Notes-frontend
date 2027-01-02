// Which fonts are drawn. What an app in Roboto needs of it is only this: files and rules are in load.js, fetched when a font with
// files of its own is chosen.
import { useEffect, useState } from 'react';
import { FONTS } from './list';

const withFiles = (ids) => ids.filter((id) => FONTS[id]?.own);
const here = new Set(); // those that can be drawn
/** (For load.js.) */
export const arrived = (id) => here.add(id);
let loading = false; // whether any were asked for: load.js goes on with that until it hears of others
const loader = () => ((loading = true), import('./load'));

/** At the start: the chosen fonts, for the first frame. They are waited for a moment only, then system fonts stand in for them. */
export const firstFonts = (...fonts) =>
  withFiles(fonts).length
    ? Promise.race([loader().then((f) => f.showFonts(fonts)), new Promise((r) => setTimeout(r, 300))]).catch(() => {})
    : null;

/**
 * The fonts to draw with, for those that are chosen: the same, except while the files of one that another device or window chose
 * are on their way. Until then the last ones stay, so that text changes once, not to a system font in between.
 */
export function useFonts({ font, noteFont }) {
  const [last, setLast] = useState({ font, noteFont });
  useEffect(() => {
    let over = false;
    const show = () => !over && setLast((l) => (l.font === font && l.noteFont === noteFont ? l : { font, noteFont }));
    const ids = withFiles([font, noteFont]);
    if (!ids.length && !here.size && !loading) show();
    else
      loader()
        .then(async (f) => {
          await f.showFonts(ids);
          if (!over) f.keepFonts(ids); // (without any: the files of the last ones go)
        })
        .catch(() => {})
        .then(show);
    return () => {
      over = true;
    };
  }, [font, noteFont]);
  return withFiles([font, noteFont]).every((id) => here.has(id)) ? { font, noteFont } : last;
}
