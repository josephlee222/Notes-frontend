import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { Box, Button, CssBaseline, ThemeProvider, Typography, useMediaQuery } from '@mui/material';
import Toast from '../../src/components/Toast.jsx';
import TopBar from '../../src/components/TopBar.jsx';
import { ShellContext } from './shell.js';
import CustomModulePage from '../../src/modules/custom/CustomModulePage.jsx';
import ModuleAction from '../../src/modules/custom/ModuleAction.jsx';
import ModuleBlock from '../../src/modules/custom/ModuleBlock.jsx';
import ModulePanel from '../../src/modules/custom/ModulePanel.jsx';
import { codeRenderers, noteMenuItems } from '../../src/modules/custom/info.js';
import { buildTheme } from '../../src/theme.js';
import { Auth } from './auth.js';
import { how } from './how.js';
import { allNotes, onNotesChanged } from './server.js';

// The app around the module: its own components, with a made-up server. Opened by itself it is at /app/m/<id> for a page and
// /app/note/<note id> for all that shows in a note; ?theme=dark&lang=ja say how. For trying more in the console:
//   preview.changeNote('sample-1', { title: 'Other' })   as if it happened on another device
//   preview.fail = 'rate_limited'                        every call of the module fails with that code; '' ends it
//   preview.slow = 2000                                  how long a call takes, in ms

const quiet = () => {};
const wide = '(min-width: 900px)';

export default function App({ manifest, base }) {
  const [message, setMessage] = useState(null);
  const [allowed, setAllowed] = useState(how.ask !== '1');
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const theme = useMemo(() => buildTheme(how.theme === 'dark' ? 'dark' : 'light', reduced), [reduced]);
  const shell = useMemo(() => ({ openDrawer: quiet, makeFile: quiet, openPdf: quiet, openPicture: quiet, closeViews: quiet, rail: false, taken: 0, toast: (text, action) => setMessage({ text, action, key: Date.now() }) }), []);
  const user = useMemo(() => {
    // (In the server's words, see asks() in app/modules/custom/__init__.py.)
    const host = (url) => String(url).replace(/^https?:\/\//, '').replace(/\/.*/, '');
    const permissions = [...(manifest.permissions || []).filter((p) => p !== 'ui').map((p) => (p === 'webhooks' && manifest.webhook ? `webhooks:${manifest.webhook.include || 'ids'}:${host(manifest.webhook.url)}` : p)), ...(manifest.network || []).map((url) => `network:${host(url)}`)];
    const slots = (manifest.slots || []).map((slot) => ({ title: slot.type === 'codeblock' ? `${manifest.name} block` : manifest.name, ...slot, entry: slot.entry || manifest.entry || 'index.html' }));
    return { modules: [{ id: manifest.id, name: manifest.name, enabled: true, custom: { ...manifest, base, permissions, granted: allowed ? permissions : [], slots } }, ...['reminders', 'tasks'].map((id) => ({ id, enabled: true }))] };
  }, [manifest, base, allowed]);
  const auth = useMemo(() => ({ user, updateUser: quiet }), [user]);
  useEffect(() => {
    window.preview.allow = () => (setAllowed(true), []);
  }, []);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Auth value={auth}>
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
      </Auth>
    </ThemeProvider>
  );
}

/** A note, as far as modules have to do with it: their blocks in it, their panels beside it and their actions. */
function Note({ user }) {
  const { id } = useParams();
  const nav = useNavigate();
  const beside = useMediaQuery(wide);
  const [, again] = useState(0);
  useEffect(() => onNotesChanged(() => again((n) => n + 1)), []);
  const note = allNotes().find((n) => n.id === id);
  const items = noteMenuItems(user);
  const [panel, setPanel] = useState(() => items.find((i) => i.type === 'panel')?.key);
  const [action, setAction] = useState(null);
  const refresh = useCallback(() => again((n) => n + 1), []);
  const host = { note, flush: async () => {}, refresh };
  if (!note) return <Typography sx={{ p: 3 }}>There is no such note.</Typography>;
  const show = (i) => (i.type === 'panel' ? setPanel(panel === i.key ? null : i.key) : setAction({ key: i.key, n: Date.now() }));
  return (
    <Box sx={{ display: 'flex' }}>
      <Box role="main" sx={{ flex: 1, minWidth: 0 }}>
        <TopBar title={note.title || 'Untitled'} back onBack={() => nav(-1)} />
        <Box sx={{ maxWidth: 760, mx: 'auto', px: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            {items.map((i) => (
              <Button key={i.key} variant={panel === i.key ? 'contained' : 'outlined'} size="small" onClick={() => show(i)}>
                {i.label}
              </Button>
            ))}
          </Box>
          <Typography component="div" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {note.content.replace(/!\[.*?\]\(.*?\)/g, '')}
          </Typography>
          {Object.values(codeRenderers(user)).map((renderer) => (
            <Block key={renderer.slot.language} renderer={renderer} />
          ))}
        </Box>
      </Box>
      {panel && <ModulePanel key={panel} open item={panel} inline={beside} onClose={() => setPanel(null)} {...host} />}
      {action && <ModuleAction key={action.n} item={action.key} onDone={() => setAction(null)} {...host} />}
    </Box>
  );
}

function Block({ renderer }) {
  const [code, setCode] = useState((renderer.slot.template || renderer.slot.language).replace(/\$0|\|$/, ''));
  const [open, setOpen] = useState(false);
  const change = (next, was) => {
    if (was !== code) throw Object.assign(new Error('The block changed'), { code: 'conflict' });
    setCode(next);
  };
  return (
    <ModuleBlock renderer={renderer} code={code} open={open} onOpen={setOpen} onChange={how.view === '1' ? undefined : change}>
      <Box component="textarea" aria-label="Code" value={code} onChange={(e) => setCode(e.target.value)} rows={Math.min(20, code.split('\n').length + 1)} sx={{ display: 'block', width: '100%', p: 1.5, border: 0, bgcolor: 'transparent', color: 'inherit', font: '14px/1.5 monospace', resize: 'none' }} />
    </ModuleBlock>
  );
}
