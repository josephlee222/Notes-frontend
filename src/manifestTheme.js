/**
 * Android draws the strip behind the gesture bar of an installed app, and its first screen, in the colours of the app's
 * manifest, whatever the page says. So there is a second manifest for the dark theme (see vite.config.js), and the page
 * names the one for the theme it has. Chrome looks at it about once a day, when the app is opened, and gives the
 * installed app the new colours by itself.
 */
export function nameManifest(dark, page = document) {
  const link = page.querySelector('link[rel=manifest]'); // (not there in development)
  const href = dark ? '/manifest-dark.webmanifest' : '/manifest.webmanifest';
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
}
