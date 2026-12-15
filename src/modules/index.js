// The module registry: every src/modules/<id>/manifest.js, read once at start-up.
// Pages, the rail and the menu ask the registry instead of listing features themselves, so adding a
// module is adding a folder. Everything here is on for everyone until module switches arrive.
import { lazyPage } from '../lazyPage';

const found = import.meta.glob('./*/manifest.js', { eager: true, import: 'default' });

// By id. Dependencies are checked by modules.test.js (see deps.js); the server will resolve them when
// modules can be switched off, so the start-up code doesn't need to.
export const MODULES = Object.values(found).sort((a, b) => a.id.localeCompare(b.id));
/** Every module's rail and menu items, tagged with the module they come from. */
export const MODULE_NAV = MODULES.flatMap((m) => m.nav.map((item) => ({ ...item, module: m.id })));

/**
 * Every module's routes. A route with `load` gets a lazy page (fetched on first visit and preloaded
 * while the app is idle, see lazyPage.jsx); a route with `redirect` points somewhere else.
 */
export const MODULE_ROUTES = MODULES.flatMap((m) =>
  m.routes.map((r) => (r.load ? { ...r, module: m.id, Page: lazyPage(r.load) } : { ...r, module: m.id })),
);
