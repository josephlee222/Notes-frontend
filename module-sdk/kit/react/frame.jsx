import { Component, useEffect, useMemo, useState } from 'react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { onTheme, theme } from '../../notes-sdk.js';
import { t } from '../texts.js';
import { Hello } from './data.js';
import { Hosts } from './hosts.jsx';
import { Failed } from './states.jsx';
import { themeOf } from './theme.js';

/** A mistake in the module shouldn't leave an empty page. */
class Safe extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? <Failed error={this.state.error} title={t('Something went wrong')} onRetry={() => this.setState({ error: null })} /> : this.props.children;
  }
}

/** What is around every page: the look, the ground, and the places for menus, questions and messages. */
export function Frame({ hello, children }) {
  const [told, setTold] = useState(theme);
  useEffect(() => onTheme(setTold), []);
  const look = useMemo(() => themeOf(told), [told]);
  return (
    <Hello value={hello}>
      <ThemeProvider theme={look}>
        <CssBaseline />
        <Safe>{children}</Safe>
        <Hosts />
      </ThemeProvider>
    </Hello>
  );
}

/** The page when there is no app around it. */
export const Alone = () => <p style={{ margin: 32, font: '16px/1.5 system-ui, sans-serif', textAlign: 'center' }}>Open this page from the Notes app.</p>;
