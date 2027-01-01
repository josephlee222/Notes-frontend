// A note of the app in the preview, with what a module has to do with it: a block in its text, a panel beside it, or something in its menu.
import { useEffect, useRef, useState } from 'react';
import { Box, Button, Fade, IconButton, InputBase, ListItemIcon, MenuItem, MenuList, Paper, Tooltip, Typography } from '@mui/material';
import ArrowBack from '@mui/icons-material/ArrowBack';
import CloseRounded from '@mui/icons-material/CloseRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import MoreVert from '@mui/icons-material/MoreVert';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import StickyNote2Outlined from '@mui/icons-material/StickyNote2Outlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Icon, openMenu, show, snack, t, trouble } from 'notes-kit/react';

const SPOKEN = 400; // ms after the last key that the note is saved, and the module hears of it
// (A field shows no lists and pictures: what stands for them in the text looks a little more like it, and goes back to what it was.)
const PICTURE = /\]\((data:[^)]+)\)/g;
const plain = (text) => text.replace(PICTURE, '](…)').replace(/^(\s*)- \[ \] /gm, '$1☐ ').replace(/^(\s*)- \[x\] /gm, '$1☑ ');
function written(text, before) {
  const pictures = [...before.matchAll(PICTURE)].map(([, url]) => url);
  return text.replace(/^(\s*)☐ /gm, '$1- [ ] ').replace(/^(\s*)☑ /gm, '$1- [x] ').replace(/\]\(…\)/g, () => `](${pictures.shift() ?? '…'})`);
}
const icon = (project) => project.icon?.d || ExtensionOutlined;

export function NoteStage({ of: preview, wide, children }) {
  const { place } = preview;
  if (place === 'block') return <BlockNote of={preview}>{children}</BlockNote>;
  return place === 'panel' ? <PanelNote of={preview} wide={wide}>{children}</PanelNote> : <ActionNote of={preview}>{children}</ActionNote>;
}

/** The bar over a note. */
const NoteBar = ({ children }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 56, px: 1, flex: 'none' }}>
    <ArrowBack aria-hidden sx={{ m: 1 }} />
    <Box sx={{ flex: 1 }} />
    {children}
  </Box>
);
const Tool = ({ label, icon: what, ...rest }) => (
  <Tooltip title={label}>
    <IconButton color="inherit" aria-label={label} {...rest} sx={{ width: 44, height: 44 }}><Icon of={what} /></IconButton>
  </Tooltip>
);

// ---- A block ----

function BlockNote({ of: { player, project, settings, set }, children }) {
  const { height, phase, code } = player;
  const [open, setOpen] = useState(false);
  const shows = phase === 'shown' && height != null;
  const quiet = phase !== 'shown' && phase !== 'starting' && phase !== 'idle';
  const reading = settings.reading;
  const text = { typography: 'body1', color: 'text.primary', lineHeight: 1.6 };
  return (
    <>
      <NoteBar>
        <Tool icon={reading ? VisibilityOutlined : EditOutlined} label={reading ? t('The note can only be read. Press to edit it') : t('The note can be edited. Press to only read it')} onClick={() => set({ reading: !reading })} />
      </NoteBar>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, pb: 3 }}>
        <Box sx={{ maxWidth: 760, mx: 'auto' }}>
          <Typography variant="h5" component="p" sx={{ fontWeight: 600, mb: 1 }}>{t('A note')}</Typography>
          <Box sx={text}>{t('What you make is a part of the text, like a picture.')}</Box>
          <Box sx={{ my: '0.9em', border: 1, borderColor: 'divider', borderRadius: '12px', overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 36, pl: 1.5, pr: 0.5, color: 'text.secondary' }}>
              <Icon of={icon(project)} sx={{ fontSize: 18 }} />
              <Typography variant="caption" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 500, lineHeight: 1.4 }}>{player.label}</Typography>
              <Button size="small" color="inherit" aria-expanded={open} onClick={() => setOpen(!open)} sx={{ minWidth: 0, px: 1, py: 0.25, fontSize: 12, borderRadius: '99px' }}>{open ? t('Hide code') : t('Show code')}</Button>
            </Box>
            {open && (
              <InputBase
                multiline
                fullWidth
                readOnly={reading}
                value={code}
                onChange={(e) => set({ code: e.target.value })}
                slotProps={{ input: { 'aria-label': t('The text of the block'), spellCheck: false } }}
                sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider', fontFamily: 'var(--mono)', fontSize: { xs: 16, sm: 13 }, lineHeight: 1.5, bgcolor: 'action.hover' }}
              />
            )}
            <Box sx={{ position: 'relative', height: shows ? height : quiet ? 168 : 120, opacity: shows || quiet || phase === 'starting' || phase === 'idle' ? 1 : 0, transition: 'height 200ms cubic-bezier(0.2, 0, 0, 1)', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>{children}</Box>
          </Box>
          <Box sx={text}>{t('And here the note goes on.')}</Box>
        </Box>
      </Box>
    </>
  );
}

// ---- A panel ----

function PanelNote({ of: preview, wide, children }) {
  const { player, project, open, setOpen } = preview;
  const head = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, pl: 2.5, pr: 1, pt: wide ? 1 : 0, pb: 1, flex: 'none' }}>
      <Icon of={icon(project)} sx={{ fontSize: 22 }} />
      <Typography variant="h6" component="p" noWrap sx={{ flex: 1, minWidth: 0 }}>{player.label}</Typography>
      <IconButton aria-label={t('Close the panel')} onClick={() => setOpen(false)}><CloseRounded /></IconButton>
    </Box>
  );
  if (!open) return <NotePage of={preview} menu />;
  return wide ? (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}><NotePage of={preview} /></Box>
      <Box component="aside" sx={{ width: 360, flex: 'none', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderLeft: 1, borderColor: 'divider' }}>{head}{children}</Box>
    </Box>
  ) : (
    <>
      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}><NotePage of={preview} /></Box>
      <Box sx={{ position: 'absolute', inset: '0 0 auto', height: '40%', bgcolor: 'rgba(0, 0, 0, 0.4)' }} />
      <Box component="aside" sx={{ position: 'absolute', inset: 'max(64px, 15%) 0 0', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRadius: '28px 28px 0 0' }}>
        <Box aria-hidden sx={{ width: 32, height: 4, borderRadius: '2px', bgcolor: 'divider', mx: 'auto', mt: 1.5, mb: 1, flex: 'none' }} />
        {head}
        {children}
      </Box>
    </>
  );
}

// ---- In the menu ----

function ActionNote({ of: preview, children }) {
  const { player, project, open, setOpen } = preview;
  const shows = open && (player.height != null || ['failed', 'stuck', 'stopped'].includes(player.phase) || (player.phase === 'idle' && player.waiting));
  return (
    <>
      <NotePage of={preview} menu={!open} />
      {open && (
        <Box onClick={(e) => e.target === e.currentTarget && setOpen(false)} sx={{ position: 'absolute', inset: 0, zIndex: 1, display: 'grid', placeItems: 'center', p: 2, bgcolor: 'rgba(0, 0, 0, 0.4)', opacity: shows ? 1 : 0, pointerEvents: shows ? 'auto' : 'none', transition: 'opacity 200ms' }}>
          <Paper role="dialog" aria-label={player.label} elevation={8} sx={{ width: 1, maxWidth: 444, borderRadius: '28px', overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, pl: 3, pr: 1.5, pt: 2, pb: 1 }}>
              <Icon of={icon(project)} sx={{ fontSize: 22 }} />
              <Typography variant="h6" component="p" noWrap sx={{ flex: 1, minWidth: 0 }}>{player.label}</Typography>
              <IconButton aria-label={t('Close')} onClick={() => setOpen(false)}><CloseRounded /></IconButton>
            </Box>
            <Box sx={{ display: 'flex', position: 'relative', height: player.height ?? 240, transition: 'height 250ms cubic-bezier(0.05, 0.7, 0.1, 1)', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>{children}</Box>
          </Paper>
        </Box>
      )}
    </>
  );
}

// ---- The note itself ----

/** A note to read and to write in, so that one sees how the module follows it. menu: its menu is open, with the module in it. */
function NotePage({ of: { player, project, settings, store, setOpen }, menu }) {
  const { note } = player;
  const isMine = settings.notes === 'mine';
  const fromMenu = (e) => {
    const notes = store.server.data.notes.filter((n) => !n.archived);
    openMenu(e, [{ heading: t('Another note') }, ...notes.map((n) => ({ label: n.locked ? t('Locked note') : n.title || n.content.slice(0, 40) || t('Untitled'), checked: n.id === note.id, disabled: n.locked, onPick: () => store.openNote(n.id) }))]);
  };
  // (Of the person's own there may be thousands: those are looked for.)
  const look = async () => {
    try {
      const { WhichNote } = await import('./WhichNote.jsx');
      const id = await show(WhichNote, { server: store.server });
      if (id) await store.openNote(id);
    } catch (error) {
      snack(trouble(error, t("Couldn't load this. Try again.")));
    }
  };
  return (
    <>
      <NoteBar>
        <Tool icon={StickyNote2Outlined} label={t('Another note')} aria-haspopup={isMine ? 'dialog' : 'menu'} disabled={!note} onClick={isMine ? look : fromMenu} />
        <Tool icon={MoreVert} label={t('Menu of the note')} disabled={menu} onClick={() => setOpen(false)} />
      </NoteBar>
      {note && <Writing key={note.id} note={note} store={store} />}
      <Fade in={menu} unmountOnExit>
        <Paper elevation={8} sx={{ position: 'absolute', zIndex: 1, top: 48, right: 12, width: 'min(260px, calc(100% - 24px))', borderRadius: '16px' }}>
          <MenuList dense={false}>
            <MenuItem disabled><ListItemIcon><PushPinOutlined fontSize="small" /></ListItemIcon>{t('Pin')}</MenuItem>
            <MenuItem autoFocus onClick={() => setOpen(true)} sx={{ minHeight: 48 }}>
              <ListItemIcon><Icon of={icon(project)} fontSize="small" /></ListItemIcon>
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{player.label}</Box>
            </MenuItem>
          </MenuList>
        </Paper>
      </Fade>
    </>
  );
}

function Writing({ note, store }) {
  const [typed, setTyped] = useState(null); // { title, content } while it isn't saved yet
  const later = useRef(0);
  const last = useRef(null);
  const save = () => {
    clearTimeout(later.current);
    if (!last.current) return;
    store.write(note.id, last.current);
    last.current = null;
    setTyped(null);
  };
  const end = useRef(save);
  useEffect(() => void (end.current = save));
  useEffect(() => () => end.current(), []);
  const now = { title: note.title, content: note.content, ...typed };
  const edit = (what) => {
    last.current = { ...last.current, ...what };
    setTyped(last.current);
    clearTimeout(later.current);
    later.current = setTimeout(() => end.current(), SPOKEN);
  };
  const locked = note.permission === 'view';
  return (
    <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, pb: 3 }}>
      <Box sx={{ maxWidth: 760, mx: 'auto' }}>
        <InputBase fullWidth multiline readOnly={locked} value={now.title} placeholder={t('Title')} onChange={(e) => edit({ title: e.target.value.replace(/\n/g, ' ') })} slotProps={{ input: { 'aria-label': t('Title') } }} sx={{ typography: 'h5', fontWeight: 600, p: 0, mb: 1 }} />
        <InputBase fullWidth multiline readOnly={locked} value={plain(now.content)} placeholder={t('Text')} onChange={(e) => edit({ content: written(e.target.value, now.content) })} slotProps={{ input: { 'aria-label': t('Text of the note') } }} sx={{ typography: 'body1', lineHeight: 1.6, p: 0 }} />
        {note.tags.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 2 }}>
            {note.tags.map((tag) => <Box key={tag} sx={{ px: 1.25, py: 0.5, borderRadius: '8px', bgcolor: 'action.hover', color: 'text.secondary', typography: 'caption' }}>{tag}</Box>)}
          </Box>
        )}
      </Box>
    </Box>
  );
}
