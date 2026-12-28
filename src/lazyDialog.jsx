// Dialogs that a page rarely opens are fetched the first time they open, not with the page. They then
// stay mounted (MountOnOpen), so closing plays the exit animation and reopening is instant.
// Use for dialogs taking an `open` prop; the first open waits for the file (usually a few KB).
import { Suspense } from 'react';
import { MountOnOpen } from './motion';
import { lazyPart } from './lazyPart';
import { DialogBoundary } from './components/ErrorBoundary';

export function lazyDialog(load) {
  const Lazy = lazyPart(load);
  function LazyDialog(props) {
    const close = props.onClose || props.onDone; // without one it is a part of the page, not a dialog
    return (
      <MountOnOpen open={!!props.open}>
        <DialogBoundary open={!!props.open} onClose={close} inline={props.inline || !close}>
          <Suspense fallback={null}>
            <Lazy {...props} />
          </Suspense>
        </DialogBoundary>
      </MountOnOpen>
    );
  }
  LazyDialog.preload = Lazy.preload;
  return LazyDialog;
}
