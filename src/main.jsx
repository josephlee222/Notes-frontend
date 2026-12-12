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

installOverlayScrollbars();
installKeyboardInset();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
