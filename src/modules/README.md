# Modules

A module is a feature with its own folder here: `tasks/`, `graph/`, `calendar/` and so on. Its
`manifest.js` says what the feature adds to the app; the registry (`index.js`) collects every
manifest, and the rail, menu and router read from the registry instead of listing features themselves.

Today every module is on for everyone. Later phases of the modules plan add per-user and admin
switches, editor features, settings pages and more slots; the manifest grows with them.

## Adding a module

1. Make a folder named after the module's id (`src/modules/<id>/`).
2. Add `manifest.js`:

   ```js
   import HubOutlined from '@mui/icons-material/HubOutlined';
   import { defineModule } from '../defineModule';

   export default defineModule({
     id: 'graph',
     name: 'Graph',
     summary: 'A map of how your notes link to each other',
     category: 'explore',
     nav: [{ id: 'graph', to: '/graph', label: 'Graph', Icon: HubOutlined, group: 'more', order: 70 }],
     routes: [{ path: '/graph', load: () => import('./GraphPage'), preload: 70 }],
   });
   ```

3. Put the module's pages and components in the same folder. Run `npm test`: `modules.test.js`
   checks every manifest.

## What a manifest holds

| Key | Meaning |
| --- | --- |
| `id` | Same as the folder name. Lower case, digits and dashes. |
| `version` | Semver, `1.0.0` by default. |
| `name`, `summary` | What people will see when they turn the module on or off. |
| `category` | `organise`, `explore`, `together`, `content` or `ai` (see `CATEGORIES`). |
| `requires` | Modules it can't work without. |
| `enhances` | Modules it adds more to when they are on (Calendar shows Tasks' due dates). |
| `nav` | Rail and menu items, in the shape of `navItems.js`. `order` places the item among all items (core ones use 10, 50, 60, 90 to 120); `also` lists other paths that count as this place. |
| `routes` | `{ path, load, preload }` for a page, or `{ path, redirect }`. `load` imports the page on demand; `preload` sets the order pages are fetched while the app is idle (lower first). |

## Rules

- A manifest is part of the start-up code, so it imports only icons and `defineModule`. Anything
  bigger goes behind a `load` function. The test refuses other imports.
- Each module's own code is reported by `npm run size` (from `dist/module-chunks.json`, written by
  the build) and checked against its budget in `scripts/perf/budget.json` (`modules`).
- A module may import from another module only if it `requires` it. Until pages can take parts from
  other modules, a part that lives on another module's page stays in that module's folder (the
  marketplace's Browse tab is `templates/Marketplace.jsx`).
