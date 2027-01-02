// The app's colours, made from one accent colour: everything that look.js needs, for the light and the dark theme, with or
// without a tinted or a black background. Each is a plain hex value, as MUI calculates with them and the frames of custom
// modules are told them. Nothing in here may need the rest of the app (module-sdk/kit has it too).
//
// The accent is only the start: it is made darker or lighter until it can be read where it is used. So any colour works, also
// one that somebody typed in. Amber is the exception: its colours were picked by hand, and stay exactly as they were.
import { amber, grey } from '@mui/material/colors';
import { getContrastRatio } from '@mui/material/styles';

/** The accent colours to choose from (named in labels.js, COLOR_NAMES). */
export const ACCENTS = { amber: amber[600], orange: '#f4761b', red: '#d63a3a', pink: '#d6337c', purple: '#7b52d9', blue: '#2b6be4', teal: '#007d78', green: '#2f7d3b', grey: '#616161' };

const HEX = /^#[0-9a-f]{6}$/i;
/** An accent as it is stored, a name from above or a hex code, as a hex code. Anything else is amber. */
export const accentHex = (accent) => (Object.hasOwn(ACCENTS, accent) ? ACCENTS[accent] : HEX.test(accent) ? `${accent}`.toLowerCase() : ACCENTS.amber);

// ---- OKLCH: lightness 0-1, chroma 0-0.4 and hue 0-360, as even to the eye as such a thing gets ----
// (Browsers can do this themselves, but MUI's own functions can't read what they give back.)
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const encoded = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** '#ffb300' -> [lightness, chroma, hue] */
export function toLch(hex) {
  const [r, g, b] = hex.match(/\w\w/g).map((c) => linear(parseInt(c, 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(x, y), ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360];
}

function toRgb(L, C, h) {
  const x = C * Math.cos((h * Math.PI) / 180);
  const y = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (L - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (L - 0.0894841775 * x - 1.291485548 * y) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** The other way round. What a screen can't show becomes greyer, not another hue. */
export function fromLch(L, C, h) {
  const light = Math.min(1, Math.max(0, L));
  let c = C;
  let rgb = toRgb(light, c, h);
  while (c > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) rgb = toRgb(light, (c = Math.max(0, c - 0.004)), h);
  return `#${rgb.map((v) => Math.round(255 * encoded(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('')}`;
}

/** The colour, made lighter (by > 0) or darker until it has this contrast with what is behind it. */
function until(colour, behind, contrast, by) {
  const [L, C, h] = toLch(colour);
  let now = colour;
  for (let l = L + by; getContrastRatio(now, behind) < contrast && l > -0.01 && l < 1.01; l += by) now = fromLch(l, C, h);
  return now;
}

/** Whether one can hardly be seen on the other. */
export function alike(a, b) {
  const [[l, c, h], [m, d, k]] = [toLch(a), toLch(b)];
  return Math.hypot(l - m, c - d, 2 * Math.sqrt(c * d) * Math.sin(((h - k) * Math.PI) / 360)) < 0.045;
}

// ---- The accent ----

// Material 3's tonal model: a bright amber is a fill (FAB, filled buttons); text, outlines, focus rings and what is chosen use a
// dark one in the light theme, which can be read on light surfaces (5.9:1 on white).
const AMBER = {
  light: { accent: amber[600], accentHover: amber[700], onAccent: '#1f1a00', primary: '#8A5A00', primaryDark: '#6B4500', primaryLight: '#FFE082', onPrimary: '#ffffff', primaryContainer: '#FFE082', onPrimaryContainer: '#261900', snackAction: amber[400] },
  dark: { accent: amber[600], accentHover: amber[700], onAccent: '#1f1a00', primary: amber[600], primaryDark: amber[800], primaryLight: amber[300], onPrimary: '#1f1a00', primaryContainer: '#4d3d10', onPrimaryContainer: '#FFE082', snackAction: '#8A5A00' },
};
const ON_LIGHT = 5.9; // on white: then it is 4.5 or more on the colours that a note can have, too
const ON_DARK = 7; // the same on the lightest dark surface, a menu
const TEXT = 4.5; // on a fill of the accent
const MENU = '#303030';

/** A fill under the mouse: darker, or lighter where its text couldn't be read then, or nobody would see it. */
function hovered(fill, text) {
  const [l, c, h] = toLch(fill);
  const darker = fromLch(l - 0.05, c, h);
  return l > 0.3 && getContrastRatio(darker, text) >= TEXT ? darker : fromLch(Math.max(l + 0.05, 0.3), c, h);
}

function lightAccent(seed) {
  const [, C, h] = toLch(seed);
  let accent = until(seed, '#ffffff', 1.6, -0.005); // (white would be a button that nobody sees)
  let onAccent = ink(seed);
  if (getContrastRatio(accent, onAccent) < TEXT || getContrastRatio(accent, '#ffffff') >= TEXT) {
    onAccent = '#ffffff';
    accent = until(accent, onAccent, TEXT, -0.005); // (half way between, neither could be read: a little darker)
  }
  const primary = until(seed, '#ffffff', ON_LIGHT, -0.005);
  const [pl, pc] = toLch(primary);
  const primaryContainer = fromLch(0.9, Math.min(C * 0.5, 0.085), h);
  return {
    accent,
    accentHover: hovered(accent, onAccent),
    onAccent,
    primary,
    primaryDark: fromLch(pl - 0.09, pc, h),
    primaryLight: primaryContainer,
    onPrimary: '#ffffff',
    primaryContainer,
    onPrimaryContainer: fromLch(0.24, Math.min(C * 0.5, 0.06), h),
  };
}

function darkAccent(seed) {
  const [, C, h] = toLch(seed);
  const accent = until(seed, MENU, 4.5, 0.005);
  const onAccent = ink(seed);
  const primary = until(seed, MENU, ON_DARK, 0.005);
  const [pl, pc] = toLch(primary);
  return {
    accent,
    accentHover: hovered(accent, onAccent),
    onAccent,
    primary,
    primaryDark: fromLch(pl - 0.06, pc, h),
    primaryLight: fromLch(pl + 0.06, pc * 0.8, h),
    onPrimary: onAccent,
    primaryContainer: fromLch(0.37, Math.min(C * 0.5, 0.08), h),
    onPrimaryContainer: fromLch(0.91, Math.min(C * 0.5, 0.07), h),
  };
}

// Nearly black, with a little of the accent.
function ink(seed) {
  const [, C, h] = toLch(seed);
  return fromLch(0.2, Math.min(C, 0.04), h);
}

function accentColors(seed, dark) {
  if (seed === ACCENTS.amber) return AMBER[dark ? 'dark' : 'light'];
  const light = lightAccent(seed);
  const night = darkAccent(seed);
  // (The bar of a message is dark in the light theme and light in the dark one.)
  return dark ? { ...night, snackAction: light.primary } : { ...light, snackAction: night.primary };
}

// ---- The surfaces ----

// What lies over the page in the dark theme, dialogs and sheets and menus over those, is lighter step by step. (MUI would
// lighten each kind by itself, up to a washed-out mid grey.)
const SURFACES = {
  light: { background: grey[100], paper: '#ffffff', surface: grey[100], surfaceScrolled: grey[200], surfaceSearch: '#e6e6e6', sheet: '#ffffff', menu: '#ffffff', border: grey[300], desk: '#e4e4e4' },
  dark: { background: '#1c1c1c', paper: '#262626', surface: grey[900], surfaceScrolled: '#2a2a2a', surfaceSearch: '#2f2f2f', sheet: '#2b2b2b', menu: MENU, border: grey[800], desk: '#1b1b1b' },
  black: { background: '#000000', paper: '#141414', surface: '#000000', surfaceScrolled: '#1a1a1a', surfaceSearch: '#212121', sheet: '#1e1e1e', menu: '#262626', border: '#333333', desk: '#000000' },
};

/** A grey with a little of the accent: as light as before. White stays nearly white, and black stays black. */
function tinting(seed, dark) {
  const [, C, h] = toLch(seed);
  const strength = Math.min(1, C / 0.1); // a grey accent tints nothing
  return (colour) => {
    const [L] = toLch(colour);
    if (L < 0.01) return colour;
    if (L > 0.999) return fromLch(0.993, 0.004 * strength, h);
    return fromLch(L - (dark ? 0 : 0.004), (dark ? 0.016 : Math.min(0.03, 0.012 + Math.max(0, 0.97 - L) * 0.25)) * strength, h); // (at most 0.03: a grey picture of a person is to stay grey)
  };
}
const mapped = (colours, change) => Object.fromEntries(Object.entries(colours).map(([name, colour]) => [name, change(colour)]));
const GREYS = Object.fromEntries(Object.entries(grey).filter(([step]) => !step.startsWith('A')));

/** All colours of a look: { mode: 'light' | 'dark', accent: a name or a hex code, tinted, black (in the dark theme only) }. */
export function colorsOf({ mode, accent, tinted = false, black = false }) {
  const dark = mode === 'dark';
  const seed = accentHex(accent);
  const plain = { ...SURFACES[dark ? (black ? 'black' : 'dark') : 'light'] };
  const tint = tinted && tinting(seed, dark);
  return { ...accentColors(seed, dark), ...(tint ? mapped(plain, tint) : plain), grey: tint ? { ...grey, ...mapped(GREYS, tint) } : grey };
}
