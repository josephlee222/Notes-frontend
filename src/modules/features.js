// Helpers for the feature switches in Settings and Admin (loaded with those pages, not at start-up).
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { CATEGORIES } from './defineModule';
import { moduleManifest } from './state';
import { translated } from './custom/info';
import { listOf, msg, t, tn } from '../i18n';

export const moduleIcon = (id) => {
  const m = moduleManifest(id);
  return m?.Icon || m?.nav[0]?.Icon || ExtensionOutlined;
};
export const nameOf = (id) => {
  const m = moduleManifest(id);
  return m ? t(m.name) : id;
};
export const names = (ids) => listOf(ids.map(nameOf));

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

const GROUP_LABELS = { organise: msg('Organise'), explore: msg('Explore and publish'), together: msg('Work together'), content: msg('In your notes'), ai: msg('AI apps') };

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
      if (g?.id !== cat) groups.push((g = { id: cat, label: t(GROUP_LABELS[cat] || cat), rows: [] }));
      g.rows.push(r);
    }
  }
  return groups;
}

/** One line for the Settings row: what is off. */
export function featuresSummary(list) {
  const off = (list || []).filter((m) => !m.enabled).map((m) => translated(m).custom?.name || nameOf(m.id));
  if (!list?.length) return t('Choose which parts of the app you use');
  if (!off.length) return t('Everything is on');
  const [first, second] = off;
  if (off.length === 1) return t('{name} turned off', { ctx: 'status', name: first });
  if (off.length === 2) return t('{first}, {second} turned off', { first, second });
  return tn(off.length - 2, '{first}, {second} and {n} more turned off', '{first}, {second} and {n} more turned off', { first, second });
}

