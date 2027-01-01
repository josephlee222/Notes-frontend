// What this person asked an admin to install, and how that stands. It is read when the first page or the window for packing opens or is looked at again, never on a timer.
import { useEffect } from 'react';
import { packages } from 'notes-sdk';
import { t, useLoad } from 'notes-kit/react';

/**
 * Gives a function: askOf(id of a module, the version it was packed in last) -> { state: 'waiting' or 'declined', version, answer }, or undefined where there is nothing to say any more: it was
 * installed, or what was declined was packed anew since. An older app knows nothing of all this.
 */
export function useAsked() {
  const { data: asked = [], reload } = useLoad(() => packages.asked());
  useEffect(() => {
    const again = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', again);
    return () => document.removeEventListener('visibilitychange', again);
  }, [reload]);
  return (id, packed) => asked.find((ask) => ask.id === id && (ask.state === 'waiting' || (ask.state === 'declined' && ask.version === packed)));
}
export const askedText = ({ state }) => (state === 'waiting' ? t('Waiting for an admin') : t('Declined'));
