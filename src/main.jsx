import './install'; // (first: the browser says early that the app can be installed)
import './backstack';
import './motion/motion.css';
import './viewport.css';
import { installOverlayScrollbars } from './overlayScrollbars';
import { installKeyboardInset } from './keyboardInset';
import { installFocusRing } from './focusRing';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/600.css';
import '@fontsource/roboto/700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { getAppearance } from './appearance';
import { storageReady } from './db';
import { firstFonts } from './fonts/use';
import { startLanguage, useLanguage } from './i18n';
import { nameManifest } from './manifestTheme';
import { signInReady } from './signIn';

installOverlayScrollbars();
installKeyboardInset();
installFocusRing();
// Already now: the browser reads it as soon as the page is there, which may be before the app is drawn (paint.js looks after
// it from then on).
const dark = (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches && 'dark')) === 'dark';
nameManifest(dark, document.documentElement.style.getPropertyValue(dark ? '--page-dark' : '--page-light')); // (put there by index.html)

// Another language draws the whole app anew, so nothing keeps text in the old one.
// eslint-disable-next-line react-refresh/only-export-components
function Root() {
  return <App key={useLanguage()} />;
}

const root = createRoot(document.getElementById('root'));
// The app is its notes on this device. Without them it would only show an empty page, so say what to do instead.
// (Public pages need no storage.)
const noStorage = async (e) => {
  console.warn('no storage', e);
  if (/^\/[su]\//.test(location.pathname)) return;
  const { default: NoStorage } = await import('./pages/NoStorage');
  root.render(<NoStorage />);
};

(async () => {
  const { font, noteFont } = getAppearance();
  await Promise.all([startLanguage(), firstFonts(font, noteFont)]); // (the fonts only when they aren't the usual ones)
  await signInReady;
  root.render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
  await storageReady();
})().catch(noStorage);
