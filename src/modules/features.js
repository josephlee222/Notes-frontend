// Helpers for the feature switches in Settings and Admin (loaded with those pages, not at start-up).
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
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

/** One line for the Settings row: what is off. */
export function featuresSummary(list) {
  const off = (list || []).filter((m) => !m.enabled).map((m) => nameOf(m.id));
  if (!list?.length) return 'Choose which parts of the app you use';
  if (!off.length) return 'Everything is on';
  return `${off.slice(0, 2).join(', ')}${off.length > 2 ? ` and ${off.length - 2} more` : ''} turned off`;
}

