import { useSyncExternalStore } from 'react';
import { shown, subscribe } from './feedback.js';
import { Safe } from './states.jsx';

/**
 * Draws what feedback.js was asked for. start() has it in the page. Each of them brings its component along, so that a page without menus has none of
 * MUI's in its package.
 */
export function Hosts() {
  const { menu, dialogs, snack } = useSyncExternalStore(subscribe, shown);
  return [menu, ...dialogs, snack].filter(Boolean).map(({ id, Component, props, open, close, broken }) => (
    <Safe key={id} onError={broken}>
      <Component {...props} open={open} close={close} />
    </Safe>
  ));
}
