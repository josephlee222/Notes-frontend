import { useCallback } from 'react';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { applySwitch, moduleOn } from './state';

/** Whether a module is on for the signed-in user (see state.js). */
export function useModule(id) {
  const { user } = useAuth();
  return moduleOn(user, id);
}

/**
 * Switch a module on or off for the signed-in user. The app changes at once; the server's answer then
 * replaces the list. On a refusal the list is fetched again (or put back) and the call rejects with the
 * server's message.
 */
export function useModuleSwitch() {
  const { updateUser } = useAuth();
  return useCallback(
    async (id, on) => {
      let before = null;
      updateUser((u) => {
        before = u.modules;
        return { ...u, modules: applySwitch(u.modules || [], id, on) };
      });
      try {
        const list = await Api.setModule(id, on);
        updateUser((u) => ({ ...u, modules: list }));
      } catch (e) {
        const now = await Api.modules().catch(() => before);
        updateUser((u) => ({ ...u, modules: now || u.modules }));
        throw e;
      }
    },
    [updateUser],
  );
}
