import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('./unsaved', () => ({ saveNow: async () => {} }));

const reload = vi.fn();
let hidden = false;
let update;
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  reload.mockClear();
  hidden = false;
  vi.stubGlobal('window', { location: { reload } });
  vi.stubGlobal('document', { get visibilityState() { return hidden ? 'hidden' : 'visible'; }, hasFocus: () => !hidden, querySelector: () => null });
  update = await import('./appUpdate');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('goes along at once in the window where Reload was tapped', async () => {
  update.reloadAsked();
  await update.appUpdate.onNeedReload();
  expect(reload).toHaveBeenCalledTimes(1);
});

it('waits in another window that is in use, until it is not', async () => {
  await update.appUpdate.onNeedReload();
  await vi.advanceTimersByTimeAsync(5000);
  expect(reload).not.toHaveBeenCalled();
  hidden = true;
  await vi.advanceTimersByTimeAsync(1000);
  expect(reload).toHaveBeenCalledTimes(1);
});

// The new version had taken over already, so there was no other sign that Reload was tapped here too.
it('goes along in that window too when Reload is tapped there', async () => {
  await update.appUpdate.onNeedReload();
  await vi.advanceTimersByTimeAsync(3000);
  update.reloadAsked();
  await vi.advanceTimersByTimeAsync(1000);
  expect(reload).toHaveBeenCalledTimes(1);
});
