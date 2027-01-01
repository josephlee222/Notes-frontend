// "Share with others here…" in the menus. What comes then (ShareSheet.jsx) is fetched when it is pressed.
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { snack, t, trouble } from 'notes-kit/react';
import { index, noteShared, readProject } from '../state/store.js';
import { hasGallery } from './here.js';

/** The item of a menu, or nothing where there is no gallery. */
export const shareItem = (onPick) => hasGallery() && { label: t('Share with others here…'), icon: GroupsOutlined, onPick };

/**
 * what: { kind: 'module' or 'part', key (here), name, icon (of a part), at: when it was changed last, shared: how it was shared, see noteShared() in state/store.js, or nothing, note(shared): keeps that }.
 * reading: a promise of the project. Gives whether it is shared now, or anew.
 */
export async function startSharing(what, reading) {
  try {
    const [{ share }, project] = await Promise.all([import('./ShareSheet.jsx'), reading]);
    return await share(what, project);
  } catch (e) {
    return void snack(trouble(e, t("Couldn't load this. Try again.")));
  }
}
/** open: what useProject() gives, when it is open. */
export function shareModule(key, open) {
  const { name, shared, at } = index.value[key] || {};
  const reading = open ? open.flush().then(() => open.editor.project) : readProject(key).then(({ project }) => project);
  return startSharing({ kind: 'module', key, name: open?.project.name ?? name, at, shared, note: (now) => noteShared(key, now) }, reading);
}
