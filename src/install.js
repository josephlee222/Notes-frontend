// Installing the app. Chromium says once, just after the app starts, that it can be installed, long before Settings is
// opened. So this listens from the start (main.jsx) and keeps what the browser said until it is needed.
let offer = null;
const listeners = new Set();
const keep = (e) => {
  offer = e;
  listeners.forEach((l) => l());
};
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // (no banner of the browser's own)
  keep(e);
});
addEventListener('appinstalled', () => keep(null));

export const onInstallOffer = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
/** The browser's offer to install the app, or null. */
export const installOffer = () => offer;
/** The browser asks the person. An offer is good for one question; after a no, the browser soon makes a new one. */
export async function install() {
  const asked = offer;
  asked.prompt();
  await asked.userChoice;
  if (offer === asked) keep(null);
}
