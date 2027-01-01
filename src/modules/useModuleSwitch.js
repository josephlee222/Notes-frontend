import { useCallback, useMemo } from 'react';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useLatest } from '../useLatest';
import { changeQueue } from './changeQueue';
import { applySwitch } from './state';

/** The list with a change in it: { id, on }, or with `granted`, a list, what the person allows a custom module. */
const apply = (list, { id, on, granted }) => (granted ? list.map((m) => (m.id === id ? { ...m, custom: { ...m.custom, granted } } : m)) : applySwitch(list || [], id, on));
// One line for the whole app: a switch flipped here and a page that opens meanwhile are about the same list.
const send = changeQueue({ apply, reload: () => Api.modules() });

/** Sends something that the server answers with the person's modules, and shows them: change(what, request), see apply() and changeQueue(). */
export function useModuleChange() {
  const { user, updateUser } = useAuth();
  const latest = useLatest(user);
  const view = useMemo(() => ({ get: () => latest.current?.modules, show: (modules) => updateUser((u) => ({ ...u, modules })) }), [latest, updateUser]);
  return useCallback((what, request) => send(view, what, request), [view]);
}

/**
 * Switch a module on or off for the signed-in user. The app changes at once, however many are switched in a row, and
 * the server's list then takes over. A switch the server refuses goes back alone, and the call rejects with its message.
 */
export function useModuleSwitch() {
  const change = useModuleChange();
  return useCallback((id, on) => change({ id, on }, () => Api.setModule(id, on)), [change]);
}
