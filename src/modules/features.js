// Helpers for the feature switches in Settings and Admin (loaded with those pages, not at start-up).
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { CATEGORIES } from './defineModule';
import { moduleManifest } from './state';

export const moduleIcon = (id) => {
  const m = moduleManifest(id);
  return m?.Icon || m?.nav[0]?.Icon || ExtensionOutlined;
};
export const nameOf = (id) => moduleManifest(id)?.name || id;
export const names = (ids) => ids.map(nameOf).join(' and ');

/** Modules in the order Settings shows them: each one followed by the modules that need it. */
export function featureRows(list) {
  const ids = list.map((m) => m.id);
  const parentOf = (id) => moduleManifest(id)?.requires.find((r) => ids.includes(r)) || null;
  const out = [];
  const add = (m, depth) => {
    out.push({ ...m, depth });
    list.filter((x) => parentOf(x.id) === m.id).forEach((x) => add(x, depth + 1));
  };
  list.filter((m) => !parentOf(m.id)).forEach((m) => add(m, 0));
  return out;
}

const GROUP_LABELS = { organise: 'Organise', explore: 'Explore and publish', together: 'Work together', content: 'In your notes', ai: 'AI apps' };

/** featureRows() split under headings by category, in CATEGORIES order (a module stays under the module it needs). */
export function featureGroups(list) {
  const rows = featureRows(list);
  const groups = [];
  let current = null;
  for (const cat of CATEGORIES) {
    for (const r of rows) {
      const root = r.depth === 0 ? r : null;
      if (root) current = moduleManifest(r.id)?.category || 'organise';
      if (current !== cat) continue;
      let g = groups.at(-1);
      if (g?.id !== cat) groups.push((g = { id: cat, label: GROUP_LABELS[cat] || cat, rows: [] }));
      g.rows.push(r);
    }
  }
  return groups;
}

/** One line for the Settings row: what is off. */
export function featuresSummary(all) {
  const list = all?.filter((m) => !m.custom); // custom modules are listed from phase 4 part 2
  const off = (list || []).filter((m) => !m.enabled).map((m) => nameOf(m.id));
  if (!list?.length) return 'Choose which parts of the app you use';
  if (!off.length) return 'Everything is on';
  return `${off.slice(0, 2).join(', ')}${off.length > 2 ? ` and ${off.length - 2} more` : ''} turned off`;
}

