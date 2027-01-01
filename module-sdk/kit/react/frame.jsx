import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { CssBaseline, GlobalStyles, ThemeProvider } from '@mui/material';
import { fitHeight, onTheme, theme } from '../../notes-sdk.js';
import { Hello } from './data.js';
import { Hosts } from './hosts.jsx';
import { Safe } from './states.jsx';
import { themeOf } from './theme.js';

/** What is around every page: the look, the ground, and the places for menus, questions and messages. */
export function Frame({ hello, children }) {
  const told = useSyncExternalStore(onTheme, theme);
  const look = useMemo(() => themeOf(told), [told]);
  const action = hello.slot?.type === 'note_action';
  useEffect(() => {
    // (Not before it is drawn: the app opens its dialog for whatever has a height, and a bare page has one.)
    if (action) fitHeight();
  }, [action]);
  return (
    <Hello value={hello}>
      <ThemeProvider theme={look}>
        <CssBaseline />
        {/* (What lies over the page has no height of its own there, and a question alone would never be seen.) */}
        {action && <GlobalStyles styles={{ 'body:has(> .MuiModal-root)': { minHeight: 320 } }} />}
        <Safe>{children}</Safe>
        <Hosts />
      </ThemeProvider>
    </Hello>
  );
}

/** The page when there is no app around it. */
export const Alone = () => <p style={{ margin: 32, font: '16px/1.5 system-ui, sans-serif', textAlign: 'center' }}>Open this page from the Notes app.</p>;
