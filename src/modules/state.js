// Which modules are on for the signed-in user. The server decides (the admin's policy, then the user's
// own choice, then what each module requires) and sends the result with the account as `user.modules`:
// [{ id, enabled, locked, reason }]. A module the server doesn't list is part of the app for everyone,
// so an older server, or a module that can't be switched yet, keeps working as before.
import { MODULES } from './index';
import { t } from '../i18n';

const BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));

/** The server's entry for a module, or null when it can't be switched. */
export const moduleState = (user, id) => user?.modules?.find((m) => m.id === id) || null;

/** Whether a module is on. Things that belong to no module (`id` empty) are always on. */
export const moduleOn = (user, id) => !id || moduleState(user, id)?.enabled !== false;

/** The manifest for an id, if the web app has one. */
export const moduleManifest = (id) => BY_ID[id] || null;

/** Modules that need `id` and are on (switching `id` off takes them with it). */
export const dependents = (list, id) =>
  list.filter((m) => m.enabled && m.id !== id && moduleManifest(m.id)?.requires.includes(id)).map((m) => m.id);

/** Modules `id` needs that are off now (switching `id` on brings them back). */
export function missingDeps(list, id) {
  const out = [];
  const visit = (mid) =>
    (moduleManifest(mid)?.requires || []).forEach((dep) => {
      const s = list.find((m) => m.id === dep);
      if (s && !s.enabled && !out.includes(dep)) {
        out.push(dep);
        visit(dep);
      }
    });
  visit(id);
  return out;
}

/**
 * The list as it will be once the server has applied a switch, so the app can change at once and the
 * server's answer then replaces it. Mirrors app/modules.py: on also turns on what it requires; off
 * turns off what requires it (their own choice is kept, so they come back with it).
 */
export function applySwitch(list, id, on) {
  const touched = on ? [id, ...missingDeps(list, id)] : [id];
  let next = list.map((m) => (touched.includes(m.id) ? { ...m, enabled: on, reason: m.locked ? m.reason : null } : m));
  // Follow the chain: modules off only because of a module that is now on come back, and modules
  // that need one that is now off go with it.
  for (let changed = true; changed; ) {
    changed = false;
    next = next.map((m) => {
      const want = m.reason?.startsWith('requires:') ? m.reason.slice(9) : null;
      if (!m.enabled && want && next.find((x) => x.id === want)?.enabled) {
        changed = true;
        return { ...m, enabled: true, reason: null };
      }
      const dep = m.enabled && moduleManifest(m.id)?.requires.find((r) => next.find((x) => x.id === r)?.enabled === false);
      if (dep) {
        changed = true;
        return { ...m, enabled: false, reason: `requires:${dep}` };
      }
      return m;
    });
  }
  return next;
}

/** A short reason for showing a module as off or locked, or null. */
export function reasonText(state) {
  if (!state?.reason) return null;
  if (state.reason === 'admin_off') return t('Turned off by your admin');
  if (state.reason === 'admin_on') return t('Always on, set by your admin');
  if (state.reason.startsWith('requires:')) {
    const dep = state.reason.slice(9);
    const m = moduleManifest(dep);
    return t('Needs {name}', { name: m ? t(m.name) : dep });
  }
  return null;
}
