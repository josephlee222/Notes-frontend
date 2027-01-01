// The module's own code files and its pictures.
import { useId, useRef } from 'react';
import { Box, Button, ButtonBase, IconButton, LinearProgress, Typography } from '@mui/material';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import CodeRounded from '@mui/icons-material/CodeRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DriveFileRenameOutlineOutlined from '@mui/icons-material/DriveFileRenameOutlineOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import { ask, commas, confirm, Icon, openMenu, snack, t, tn } from 'notes-kit/react';
import { focusBack } from '../data/focusBack.js';
import { setFile } from '../model/project.js';
import { atLogic, partTitle, screenName } from '../problems/titles.js';
import { PICTURES_MOST } from '../state/store.js';
import { useProject } from '../state/useProject.jsx';
import { GroupName } from '../ui/controls.jsx';
import { pickPicture } from '../ui/pickPicture.js';
import { fileName, fileTrouble, importedBy, picturesUse, renameCode, replacePicture, sizeText, withoutCode, withoutPicture } from './files.js';
import { Lines, Nothing, Words } from './Section.jsx';

const bytesIn = (text) => new TextEncoder().encode(text).length;
const linesIn = (text) => {
  const { length } = text.trimEnd().split('\n');
  return tn(length, '{n} line', '{n} lines');
};
const wordsFor = (project, names) => commas(names.map((name) => (name.includes('.') ? name : screenName(project, name))));

export function Files() {
  const open = useProject();
  return (
    <>
      <GroupName sx={{ mt: 0, mb: 1 }}>{t('Code files')}</GroupName>
      <CodeFiles open={open} />
      <GroupName sx={{ mt: 3, mb: 1 }}>{t('Pictures')}</GroupName>
      <Pictures open={open} />
    </>
  );
}

/** A message with Undo for what was just done: it does nothing any more once something else was changed. */
const undoable = ({ editor, undo }, text) => {
  const after = editor.project;
  snack(text, { undo: () => editor.project === after && undo() });
};

function CodeFiles({ open }) {
  const { project, change, setView, editor } = open;
  const files = Object.entries(project.files);
  const list = useRef(null);
  const goTo = (name) => setView(atLogic(project, name));
  const add = async () => {
    const name = await ask({ title: t('New code file'), label: t('Name'), ok: t('Create'), placeholder: 'week.js', clean: fileName, check: (made) => fileTrouble(editor.project, made), helperText: t('For functions that several screens use, or for styles (looks.css).') });
    if (!name) return;
    change((p) => setFile(p, name, ''));
    goTo(name);
  };
  const rename = async (from) => {
    const to = await ask({ title: t('Rename {name}', { name: from }), label: t('Name'), ok: t('Rename'), value: from, clean: fileName, check: (made) => fileTrouble(editor.project, made, from) });
    if (to && to !== from) change((p) => renameCode(p, from, to));
    focusBack(list, to || from);
  };
  const remove = async (name) => {
    const by = importedBy(project, name);
    const filled = !!project.files[name].trim();
    if ((filled || by.length) && !(await confirm({ title: t('Delete “{name}”?', { name }), text: by.length ? t('It is used by {places}. That will not run without it.', { places: wordsFor(project, by) }) : t('Nothing imports it.'), ok: t('Delete'), danger: true }))) return;
    focusBack(list, files.findIndex(([one]) => one === name));
    change((p) => withoutCode(p, name));
    undoable(open, t('“{name}” was deleted', { name }));
  };
  const button = (
    <Button data-add size="small" startIcon={<AddRounded />} onClick={add}>
      {t('Add a file')}
    </Button>
  );
  if (!files.length) return <Box ref={list}><Nothing action={<Box sx={{ ml: -2 }}>{button}</Box>}>{t('Each screen has a file of its own already. More files are for functions that several of them use, and for styles.')}</Nothing></Box>;
  return (
    <Box ref={list}>
      <Lines aria-label={t('Code files')}>
        {files.map(([name, body]) => (
          <Box component="li" key={name} data-item={name} sx={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <ButtonBase onClick={() => goTo(name)} sx={{ flex: 1, minWidth: 0, gap: 2, pl: 2, pr: 7, minHeight: 60, justifyContent: 'flex-start', textAlign: 'left', '--focus-offset': '-2px', '&:hover': { bgcolor: 'action.hover' } }}>
              <Icon of={name.endsWith('.css') ? PaletteOutlined : CodeRounded} sx={{ fontSize: 22, color: 'text.secondary' }} />
              <Words mono name={name} note={body.trim() ? [linesIn(body), sizeText(bytesIn(body))].join(' · ') : t('Empty')} />
            </ButtonBase>
            <IconButton
              size="small"
              aria-label={t('More about {name}', { name })}
              aria-haspopup="menu"
              onClick={(e) =>
                openMenu(e, [
                  { label: t('Rename'), icon: DriveFileRenameOutlineOutlined, onPick: () => rename(name) },
                  { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: () => remove(name) },
                ])
              }
              sx={{ position: 'absolute', right: 10, color: 'text.secondary' }}
            >
              <MoreVertRounded fontSize="small" />
            </IconButton>
          </Box>
        ))}
      </Lines>
      <Box sx={{ mt: 1, ml: -0.5 }}>{button}</Box>
    </Box>
  );
}

function Pictures({ open }) {
  const { project, change, editor } = open;
  const all = Object.entries(project.pictures);
  const used = all.reduce((n, [, url]) => n + url.length, 0);
  const full = used / PICTURES_MOST;
  const meter = useId();
  const list = useRef(null);
  const replace = async (old) => {
    const before = editor.project.pictures;
    const path = await pickPicture(open);
    const now = path?.replace(/^pictures\//, '');
    if (!now || now === old) return;
    change((p) => replacePicture(p, old, now));
    const fresh = !(now in before);
    snack(fresh ? t('The new picture shows wherever the old one was') : t('“{name}” shows wherever “{old}” was', { name: now, old }));
  };
  const remove = async (name) => {
    const uses = picturesUse(project, name);
    const places = uses.slice(0, 3).map((use) => (use.kind === 'part' ? partTitle(use.part) : wordsFor(project, [use.name])));
    if (uses.length && !(await confirm({ title: t('Delete “{name}”?', { name }), text: t('It shows here: {places}. There will be nothing in its place.', { places: commas(places, uses.length > 3 && '…') }), ok: t('Delete'), danger: true }))) return;
    focusBack(list, all.findIndex(([one]) => one === name));
    change((p) => withoutPicture(p, name));
    undoable(open, t('“{name}” was deleted', { name }));
  };
  const menu = (e, name) =>
    openMenu(e, [
      { label: t('Put another one in its place'), icon: SwapHorizRounded, onPick: () => replace(name) },
      { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: () => remove(name) },
    ]);
  const button = (
    <Button data-add size="small" startIcon={<AddPhotoAlternateOutlined />} onClick={() => pickPicture(open)}>
      {t('Add a picture')}
    </Button>
  );
  if (!all.length) return <Box ref={list}><Nothing action={<Box sx={{ ml: -2 }}>{button}</Box>}>{t('Pictures of your own, for the layout. They are made small by themselves and packed with the module.')}</Nothing></Box>;
  return (
    <Box ref={list}>
      <Box component="ul" aria-label={t('Pictures')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(150px, 1fr))' }, gap: 1.5 }}>
        {all.map(([name, url]) => (
          <Box component="li" key={name} data-item={name} sx={{ border: 1, borderColor: 'divider', borderRadius: '16px', bgcolor: 'background.paper', overflow: 'hidden', position: 'relative' }}>
            <Box sx={{ height: 104, display: 'grid', placeItems: 'center', bgcolor: 'action.hover', p: 1 }}>
              <Box component="img" src={url} alt="" decoding="async" sx={{ maxWidth: '100%', maxHeight: 88, objectFit: 'contain', borderRadius: '8px', display: 'block' }} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', pl: 1.5, pr: 0.5, py: 0.5 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap title={name} sx={{ fontFamily: 'var(--mono)', fontSize: '0.8125rem', fontWeight: 600 }}>{name}</Typography>
                <Typography variant="caption" color="textSecondary">{sizeText(url.length)}</Typography>
              </Box>
              <IconButton size="small" aria-label={t('More about {name}', { name })} aria-haspopup="menu" onClick={(e) => menu(e, name)} sx={{ color: 'text.secondary' }}>
                <MoreVertRounded fontSize="small" />
              </IconButton>
            </Box>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, mt: 1, ml: -0.5 }}>
        {button}
        <Box sx={{ flex: '1 1 200px', maxWidth: 320, ml: 'auto', display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <LinearProgress aria-labelledby={meter} variant="determinate" value={Math.min(full, 1) * 100} color={full > 0.95 ? 'error' : 'primary'} sx={{ flex: 1, height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 3, ...(full <= 0.95 && { bgcolor: 'accent.main' }) } }} />
          <Typography id={meter} variant="caption" color={full > 0.95 ? 'error' : 'textSecondary'} sx={{ whiteSpace: 'nowrap' }}>
            {t('{used} of {limit} used', { used: sizeText(used), limit: sizeText(PICTURES_MOST) })}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
