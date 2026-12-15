// A module is a feature that can be described, and later switched on or off, on its own: Tasks, Graph,
// Calendar and so on. Each one has a folder under src/modules/ with a `manifest.js` that calls
// defineModule(). The registry (./index.js) collects them; README.md lists what a manifest may hold.
//
// Manifests are loaded with the app's start-up code, so they hold only plain data, icons and `load`
// functions that import the module's pages on demand. modules.test.js checks every manifest.

const DEFAULTS = { version: '1.0.0', requires: [], enhances: [], nav: [], routes: [] };

/** Fills in the defaults; the shape itself is checked by modules.test.js, not at run time. */
export function defineModule(manifest) {
  return Object.freeze({ ...DEFAULTS, ...manifest });
}

// The groups modules are listed under (Settings › Features, in a later phase), in order.
export const CATEGORIES = ['organise', 'explore', 'together', 'content', 'ai'];
