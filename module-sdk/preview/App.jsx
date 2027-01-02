import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { CssBaseline, ThemeProvider, Typography, useMediaQuery } from '@mui/material';
import { DEFAULTS } from '../../src/appearance.js';
import Toast from '../../src/components/Toast.jsx';
import TopBar from '../../src/components/TopBar.jsx';
import { ShellContext } from './shell.js';
import { useFonts } from '../../src/fonts/use.js';
import { language } from '../../src/i18n/index.js';
import CustomModulePage from '../../src/modules/custom/CustomModulePage.jsx';
import { paint } from '../../src/paint.js';
import { buildTheme } from '../../src/theme.js';
import TryNote from '../../src/trying/TryNote.jsx';
import { AuthContext } from './auth.js';
import { how } from './how.js';
import { infoOf } from './packages.js';
import { allNotes, server } from './server.js';

// The app around the module: its own components, with a made-up server. Opened by itself it is at /app/m/<id> for a page and
// /app/note/<note id> for all that shows in a note; ?theme=dark&lang=ja say how (how.js). For trying more in the console:
//   preview.changeNote('sample-1', { title: 'Other' })   as if it happened on another device
//   preview.keep('view', { sort: 'title' })              so does what the module keeps; preview.kept() shows all of it
//   preview.takeBack('notes.read')                       the person takes this back in Settings (without a name: all of it)
//   preview.decide('water', 'declined', 'Not now')        an admin answers what was asked for in the window of packages.offer
//   preview.fail = 'rate_limited'                        every call of the module fails with that code; '' ends it
//   preview.slow = 2000                                  how long a call takes, in ms

const quiet = () => {};
const look = { ...DEFAULTS, theme: how.theme === 'dark' ? 'dark' : 'light', accent: how.accent, tinted: how.tinted === '1', black: how.black === '1', textSize: Number(how.size) || DEFAULTS.textSize, font: how.font || DEFAULTS.font };

export default function App({ manifest, base }) {
  const [message, setMessage] = useState(null);
  const [granted, setGranted] = useState(() => (how.ask === '1' ? [] : infoOf(manifest).permissions)); // (what is optional the module has to ask for)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const { font } = useFonts(look);
  const theme = useMemo(() => buildTheme(look.theme, reduced, { ...look, font }), [reduced, font]);
  useLayoutEffect(() => paint(look.theme === 'dark', look, language()), []);
  const shell = useMemo(() => ({ openDrawer: quiet, makeFile: quiet, openPdf: quiet, openPicture: quiet, closeViews: quiet, rail: false, taken: 0, toast: (text, action) => setMessage({ text, action, key: Date.now() }) }), []);
  const user = useMemo(() => {
    const info = infoOf(manifest);
    return { display_name: 'You', modules: [{ id: manifest.id, name: manifest.name, enabled: true, custom: { ...info, base, granted } }, ...['reminders', 'tasks'].map((id) => ({ id, enabled: true }))] };
  }, [manifest, base, granted]);
  const auth = useMemo(() => ({ user, updateUser: quiet }), [user]);
  useEffect(() => {
    window.preview.consent = (allow, { permissions = [], optional = [] } = {}) => setGranted((now) => (allow ? [...new Set([...now, ...permissions, ...optional])] : now.filter((p) => optional.length && !optional.includes(p))));
    window.preview.takeBack = (name) => window.preview.consent(false, name ? { optional: [name] } : {});
  }, []);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthContext value={auth}>
        <ShellContext value={shell}>
          <BrowserRouter basename="/app">
            <Routes>
              <Route path="/m/:id" element={<CustomModulePage />} />
              <Route path="/note/:id" element={<Note user={user} />} />
              <Route path="*" element={<Navigate to={manifest.slots?.some((s) => s.type === 'page') ? `/m/${manifest.id}` : `/note/${allNotes()[0].id}`} replace />} />
            </Routes>
          </BrowserRouter>
          <Toast msg={message} onClose={() => setMessage(null)} />
        </ShellContext>
      </AuthContext>
    </ThemeProvider>
  );
}

function Note({ user }) {
  const { id } = useParams();
  const nav = useNavigate();
  if (!allNotes().some((n) => n.id === id)) return <Typography sx={{ p: 3 }}>There is no such note.</Typography>;
  return <TryNote user={user} notes={server} id={id} reading={how.view === '1'} sheet top={(note) => <TopBar title={note.title || 'Untitled'} back onBack={() => nav(-1)} />} />;
}
