import { useAuth } from '../AuthContext';
import { moduleOn } from './state';

/** Whether a module is on for the signed-in user (see state.js). To switch one: useModuleSwitch.js. */
export function useModule(id) {
  const { user } = useAuth();
  return moduleOn(user, id);
}
