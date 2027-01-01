// Whether there is a gallery: what people on this server share in the maker (`gallery` in notes-sdk.js). An older app has none, and then nothing here leads to it.
import { useEffect, useSyncExternalStore } from 'react';
import { permissions } from 'notes-sdk';

const listeners = new Set();
let missing = false; // the app said so

export const hasGallery = () => !missing && permissions.has('gallery');
const onChange = (fn) => {
  listeners.add(fn);
  const stop = permissions.onChange(fn);
  return () => {
    listeners.delete(fn);
    stop();
  };
};
/** The same for what is drawn: it goes as soon as the app says that there is none. */
export const useHasGallery = () => useSyncExternalStore(onChange, hasGallery);

/** Whether an error says that this app has none. */
export const isMissing = (error) => error?.code === 'unknown_method';
/** From then on it counts as that, until the maker is opened anew. */
export function noteMissing() {
  missing = true;
  listeners.forEach((fn) => fn());
}
/** For a page: whether that is what came of it. */
export function useMissing(error) {
  const is = isMissing(error);
  useEffect(() => void (is && noteMissing()), [is]);
  return is;
}
