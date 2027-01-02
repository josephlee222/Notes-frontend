/**
 * Android draws the strip behind the gesture bar of an installed app, and its first screen, in the colours of the app's
 * manifest, whatever the page says. So there is one for each colour that the page can have, and the page names its own:
 * those of the light and the dark theme are files (see vite.config.js), and nginx.conf makes the others out of the first.
 * Chrome looks at it about once a day, when the app is opened, and gives the installed app the new colours by itself.
 *
 * colour: that of the page, when it may be another than the usual one of its theme.
 */
export function nameManifest(dark, colour, page = document) {
  const link = page.querySelector('link[rel=manifest]'); // (not there in development)
  const own = colour && colour !== (dark ? '#1c1c1c' : '#f5f5f5') ? colour.replace('#', '-') : dark ? '-dark' : '';
  const href = `/manifest${own}.webmanifest`;
  if (link && link.getAttribute('href') !== href) link.setAttribute('href', href);
}
