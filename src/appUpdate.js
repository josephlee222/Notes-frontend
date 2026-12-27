// A new version of the app: noticing it, and going over to it without taking anything away from the person.
import { saveNow } from './unsaved';

const HOUR = 3600e3;
const inDialog = () => !!document.querySelector('.MuiModal-root:not(.MuiModal-hidden)');
const working = new Set();
/** isWorking() is true while a reload would cut something off, such as a file on its way up. */
export const holdUpdate = (isWorking) => working.add(isWorking);
const inUse = () => (document.visibilityState === 'visible' && document.hasFocus()) || inDialog() || [...working].some((f) => f());
let asked = false;

/** The person tapped Reload in this window. */
export const reloadAsked = () => (asked = true);

/** For useRegisterSW. */
export const appUpdate = {
  // An app left open for days would only hear of an update from a page load: look when it comes back to the front.
  onRegisteredSW(_url, registration) {
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - last < HOUR) return;
      last = Date.now();
      registration?.update().catch(() => {});
    });
  },
  // The new version has taken over, in every open window of the app. The one where Reload was tapped goes along now;
  // another one when nobody is busy in it.
  async onNeedReload() {
    await saveNow();
    if (asked || !inUse()) {
      window.location.reload();
      return;
    }
    const check = setInterval(async () => {
      if (!asked && inUse()) return; // (Reload may be tapped in this window too)
      clearInterval(check);
      await saveNow();
      window.location.reload();
    }, 1000);
  },
};
