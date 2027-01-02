// What the look changes outside the MUI theme: the page behind everything, the browser's bars, the text size and how notes are
// set. The colours of the page are kept for the next start, where the lines in index.html put them on the first frame, before
// any of the app is there.
import { DEFAULTS, SPACINGS } from './appearance';
import { DEFAULT_FONT, knownFont, noteFamilies } from './fonts/list';
import { nameManifest } from './manifestTheme';
import { colorsOf } from './palette';

const KEY = 'notes.look'; // "page bar page bar size": light, then dark. Missing while all of it is as it always was.

/** The colours of the page and of the browser's bar in both themes, and the text size, as the first frame needs them. */
export function firstFrame({ accent, tinted, black, textSize }) {
  const colours = ['light', 'dark'].flatMap((mode) => {
    const { background, surface } = colorsOf({ mode, accent, tinted, black });
    return [background, surface];
  });
  return [...colours, `${textSize}%`];
}
const USUAL = firstFrame(DEFAULTS).join(' ');

// The browser's own bars: one tag for each theme of the device (index.html), both the same where the app has a theme of its own.
// The Android status bar blends into the surface-coloured top bar.
let bars; // (tag) => colour
let cover;
function colourBars() {
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    const colour = cover || bars?.(m);
    if (colour && m.content !== colour) m.content = colour;
  }
}
/** Gives the bars the colour of something that lies over the whole page. Called without one they are the page's again. */
export function coverBars(colour) {
  cover = colour;
  colourBars();
}

const QUIET = 1000;
let naming;
let painting;
let before;

/** dark: whether the app is, now; look: see appearance.js; lang: the app's language. Only what is different gets written. */
export function paint(dark, look, lang) {
  const root = document.documentElement;
  const frame = firstFrame(look);
  const [light, lightBar, night, nightBar, size] = frame;
  const theme = dark ? 'dark' : 'light';
  const put = (name, value) => {
    if (root.style.getPropertyValue(name) === String(value || '')) return;
    if (value) root.style.setProperty(name, value);
    else root.style.removeProperty(name);
  };
  // Bars fade when the page scrolls under them, but not when everything around them changes at once (look.js).
  const colours = [theme, ...frame.slice(0, 4)].join(' ');
  if (before && before !== colours) {
    root.dataset.painting = '';
    cancelAnimationFrame(painting);
    painting = requestAnimationFrame(() => (painting = requestAnimationFrame(() => delete root.dataset.painting)));
  }
  before = colours;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  put('--page-light', light);
  put('--page-dark', night);
  // In percent of the browser's own text size, which some people have set larger.
  if ((root.style.fontSize || '100%') !== size) root.style.fontSize = look.textSize === DEFAULTS.textSize ? '' : size;
  const ofNotes = noteFamilies(look.noteFont, lang);
  put('--note-font', ofNotes);
  // Some fonts make one arrow of "->". Not here: a caret has to stand between the two, and the editor never joins letters.
  put('font-variant-ligatures', (ofNotes ? look.noteFont : knownFont(look.font)) !== DEFAULT_FONT && 'none');
  put('--tails', [look.font, look.noteFont].some((font) => knownFont(font) !== DEFAULT_FONT) && '0.05em'); // (see noteText.js)
  const leading = Object.hasOwn(SPACINGS, look.spacing) && SPACINGS[look.spacing];
  put('--note-leading', leading !== 1 && leading);
  bars = (m) => ((look.theme === 'system' ? m.media.includes('dark') : dark) ? nightBar : lightBar);
  colourBars();
  // (Once a colour that is being dragged has come to rest: the browser reads the manifest again each time.)
  clearTimeout(naming);
  naming = setTimeout(nameManifest, QUIET, dark, dark ? night : light);
  try {
    const keep = frame.join(' ');
    if (keep === USUAL) localStorage.removeItem(KEY);
    else if (keep !== localStorage.getItem(KEY)) localStorage.setItem(KEY, keep);
  } catch {
    // storage is full or blocked: the first frame is the usual one
  }
}
