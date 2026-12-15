import { useAuth } from '../AuthContext';
import { lazyPage } from '../lazyPage';
import { moduleOn } from './state';

// The "turned off" page is rarely seen, so it isn't part of the start-up code.
const ModuleOffPage = lazyPage(() => import('./ModuleOff'));

/** A module's route: its page while the module is on, otherwise a page saying it is off. */
export function ModuleRoute({ id, children }) {
  const { user } = useAuth();
  return moduleOn(user, id) ? children : <ModuleOffPage id={id} />;
}
