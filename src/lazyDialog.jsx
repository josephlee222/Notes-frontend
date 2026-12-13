// Dialogs that a page rarely opens are fetched the first time they open, not with the page. They then
// stay mounted (MountOnOpen), so closing plays the exit animation and reopening is instant.
// Use for dialogs taking an `open` prop; the first open waits for the file (usually a few KB).
import { lazy, Suspense } from 'react';
import { MountOnOpen } from './motion';

export function lazyDialog(load) {
  const Lazy = lazy(load);
  function LazyDialog(props) {
    return (
      <MountOnOpen open={!!props.open}>
        <Suspense fallback={null}>
          <Lazy {...props} />
        </Suspense>
      </MountOnOpen>
    );
  }
  LazyDialog.preload = load;
  return LazyDialog;
}
