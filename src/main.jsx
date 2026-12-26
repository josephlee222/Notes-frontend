import './backstack';
import './motion/motion.css';
import './viewport.css';
import { installOverlayScrollbars } from './overlayScrollbars';
import { installKeyboardInset } from './keyboardInset';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/600.css';
import '@fontsource/roboto/700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { startLanguage, useLanguage } from './i18n';

installOverlayScrollbars();
installKeyboardInset();

// Another language draws the whole app anew, so nothing keeps text in the old one.
// eslint-disable-next-line react-refresh/only-export-components
function Root() {
  return <App key={useLanguage()} />;
}

startLanguage().then(() =>
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  ),
);
