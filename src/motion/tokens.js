// Material 3 motion tokens: the only place the app's durations and easing curves are defined.
// JS (MUI theme, inline transitions) reads them from here, CSS reads the same values as custom
// properties (see cssVars, installed by the theme on :root). Pick a token by what moves:
// emphasized for anything that crosses the screen or changes shape, standard for small state changes;
// the Decelerate variants for things entering, Accelerate for things leaving.
export const EASE = {
  emphasized: 'cubic-bezier(0.2, 0, 0, 1)',
  emphasizedDecelerate: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
  emphasizedAccelerate: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  standardDecelerate: 'cubic-bezier(0, 0, 0, 1)',
  standardAccelerate: 'cubic-bezier(0.3, 0, 1, 1)',
  linear: 'linear',
};

export const DUR = {
  short1: 50,
  short2: 100,
  short3: 150,
  short4: 200,
  medium1: 250,
  medium2: 300,
  medium3: 350,
  medium4: 400,
  long1: 450,
  long2: 500,
};

// Pairs used by more than one surface.
export const TIMING = {
  // Surfaces growing out of their trigger: the rail menu, the Labels panel.
  expand: { enter: DUR.medium4, exit: DUR.short4 },
  // Modal side sheets and the phone navigation drawer.
  drawer: { enter: DUR.medium3, exit: DUR.short4 },
  // Dialogs, menus and popovers.
  dialog: { enter: DUR.medium2, exit: DUR.short3 },
  menu: { enter: DUR.medium1, exit: DUR.short3 },
  snackbar: { enter: DUR.medium1, exit: DUR.short3 },
  // Expanding and collapsing parts of a page (label trees, done tasks, resolved comments).
  fold: { enter: DUR.medium2, exit: DUR.medium1 },
};

/** A CSS `transition` value: transition(['opacity', 'transform'], DUR.short4, EASE.standard). */
export function transition(props, ms, ease = EASE.standard, delay = 0) {
  return [].concat(props).map((p) => `${p} ${ms}ms ${ease}${delay ? ` ${delay}ms` : ''}`).join(', ');
}

// The chevron of a folding row turns with the rows it shows or hides.
export const chevronTransition = transition('transform', DUR.short4, EASE.standard);

// Custom properties for CSS: --ease-emphasized, --dur-medium2 ...
export const cssVars = Object.fromEntries([
  ...Object.entries(EASE).map(([k, v]) => [`--ease-${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}`, v]),
  ...Object.entries(DUR).map(([k, v]) => [`--dur-${k}`, `${v}ms`]),
]);
