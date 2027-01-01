// The files of the module: a list beside the editor where there is room for it, else tabs over it. A press opens one; what is behind ⋮ is for files of one's own.
import { useEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Collapse, IconButton, Tooltip, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DriveFileRenameOutlineOutlined from '@mui/icons-material/DriveFileRenameOutlineOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import FunctionsOutlined from '@mui/icons-material/FunctionsOutlined';
import InsertDriveFileOutlined from '@mui/icons-material/InsertDriveFileOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { ask, Icon, openMenu, snack, t } from 'notes-kit/react';
import { setFile } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { screenTitle } from '../ui/ScreenPicker.jsx';
import { addFile, cleanName, filesOf, renameOwnFile, usersOf, wrongName } from './files.js';
import { memoryOf, remember } from './memory.js';

/** What can be done with files: { open(name), create(), menu(event, file) }. */
export function useFiles() {
  const open = useProject();
  const { project, change, setView, editor, undo } = open;
  const go = (name) => {
    remember(open.key, { focus: 'files' });
    if (project.screens[name]) setView({ logic: null, screen: name, part: null, asCode: project.logic[name]?.use !== 'code' });
    else setView({ logic: name, asCode: name === 'shared' && project.logic.shared?.use !== 'code' });
  };
  const create = async () => {
    const name = await ask({
      title: t('New file'),
      ok: t('Create'),
      placeholder: 'week.js',
      helperText: t('.js for functions, .css for how things look'),
      clean: cleanName,
      check: (text) => wrongName(editor.project, text),
      slotProps: { htmlInput: { autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } },
    });
    if (!name) return;
    change((p) => addFile(p, name));
    remember(open.key, { focus: 'editor' });
    setView({ logic: name });
  };
  const rename = async (file) => {
    const name = await ask({ title: t('Rename {name}', { name: file }), ok: t('Rename'), value: file, clean: cleanName, check: (text) => wrongName(editor.project, text, file) });
    if (!name || name === file) return;
    change((p) => renameOwnFile(p, file, name));
    setView({ logic: name });
  };
  const remove = (file) => {
    const body = editor.project.files[file];
    const users = usersOf(editor.project, file);
    change((p) => setFile(p, file, null));
    const after = editor.project;
    setView({ logic: null });
    snack(users.length ? t('{name} was deleted, and {users} still imports it', { name: file, users: users[0] }) : t('{name} was deleted', { name: file }), {
      // (When nothing came after it, this is the same as Undo.)
      undo: () => (editor.project === after ? undo() : change((p) => setFile(p, file, body))),
    });
  };
  const menu = (e, file) =>
    openMenu(
      e,
      [
        { label: t('Rename'), icon: DriveFileRenameOutlineOutlined, onPick: () => rename(file) },
        { label: t('Delete'), icon: DeleteOutlineRounded, danger: true, onPick: () => remove(file) },
      ],
      { label: file },
    );
  return { open: go, create, menu };
}

const iconOf = ({ name, file }) => (name === 'shared' ? FunctionsOutlined : file.endsWith('.css') ? PaletteOutlined : InsertDriveFileOutlined);
/** Brings the focus back to the file that was pressed: another file is another editor, and all of this is drawn anew. */
function useFocusBack(chosen) {
  const { key } = useProject();
  useEffect(() => {
    if (memoryOf(key).focus !== 'files') return;
    remember(key, { focus: null });
    chosen.current?.focus({ preventScroll: true });
  }, [key, chosen]);
}

export function FilesColumn({ name, files, onGuide }) {
  const { project, key } = useProject();
  const { screens, own, made } = filesOf(project);
  const isMade = made.some((f) => f.name === name);
  const [all, setAll] = useState(memoryOf(key).made || isMade);
  const chosen = useRef(null);
  useFocusBack(chosen);
  useEffect(() => void chosen.current?.scrollIntoView({ block: 'nearest' }), []);
  const row = (f, more = {}) => <FileRow key={f.name} {...f} on={f.name === name} icon={iconOf(f)} title={project.screens[f.name] ? screenTitle(project, f.name) : f.name === 'shared' ? t('Shared functions') : undefined} onPress={() => files.open(f.name)} innerRef={f.name === name ? chosen : undefined} {...more} />;
  return (
    <Box component="nav" aria-label={t('Files')} sx={{ width: 180, flex: 'none', borderRight: 1, borderColor: 'divider', overflowY: 'auto', overscrollBehavior: 'contain', px: 1, pt: 1.5, pb: 2 }}>
      <Typography variant="caption" color="textSecondary" component="h2" sx={{ display: 'block', fontWeight: 600, fontSize: '0.8125rem', px: 1.25, mb: 0.75 }}>
        {t('Files')}
      </Typography>
      {screens.map((f) => row(f))}
      {row({ name: 'shared', file: 'shared.js' })}
      {own.map((f) => row(f, { onMenu: (e) => files.menu(e, f.name) }))}
      <ButtonBase onClick={files.create} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.25, minHeight: 40, px: 1.25, borderRadius: '12px', color: 'primary.main', fontSize: '0.875rem', fontWeight: 600, '&:hover': { bgcolor: 'action.hover' } }}>
        <AddRounded sx={{ fontSize: 20 }} />
        {t('New file')}
      </ButtonBase>
      <ButtonBase
        aria-expanded={all}
        onClick={() => {
          remember(key, { made: !all });
          setAll(!all);
        }}
        sx={{ width: '100%', justifyContent: 'flex-start', gap: 0.5, minHeight: 36, px: 1.25, mt: 1.5, borderRadius: '12px', color: 'text.secondary', fontSize: '0.8125rem', fontWeight: 600, textAlign: 'left', '&:hover': { bgcolor: 'action.hover' } }}
      >
        <Box component="span" sx={{ flex: 1 }}>{t('Made for you')}</Box>
        <ExpandMoreRounded sx={{ fontSize: 20, transition: 'transform 200ms', transform: all ? 'rotate(180deg)' : 'none' }} />
      </ButtonBase>
      <Collapse in={all} unmountOnExit>
        {row({ name: 'kit.js', file: 'kit.js' }, { icon: LockOutlined, title: t('Everything that modules can do: it is in the guide'), onPress: onGuide })}
        {made.map((f) => row(f, { icon: LockOutlined, title: t('The maker writes this file') }))}
      </Collapse>
    </Box>
  );
}

function FileRow({ file, icon, on, title, onPress, onMenu, innerRef }) {
  const button = (
    <ButtonBase
      ref={innerRef}
      aria-current={on ? 'page' : undefined}
      onClick={onPress}
      onContextMenu={onMenu && ((e) => (e.preventDefault(), onMenu(e)))}
      sx={{
        ...{ width: '100%', justifyContent: 'flex-start', gap: 1.25, minHeight: 40, pl: 1.25, pr: onMenu ? 4.5 : 1.25, borderRadius: '12px', fontSize: '0.875rem', fontWeight: 500, textAlign: 'left', transition: 'background-color 150ms' },
        ...(on ? { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } : { '&:hover': { bgcolor: 'action.hover' } }),
      }}
    >
      <Icon of={icon} sx={{ fontSize: 20, flex: 'none', ...(!on && { color: 'text.secondary' }) }} />
      <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file}</Box>
    </ButtonBase>
  );
  return (
    <Box sx={{ position: 'relative', mb: 0.25, '&:hover .more, &:focus-within .more': { opacity: 1 } }}>
      {title ? <Tooltip title={title} placement="right" enterDelay={600} describeChild>{button}</Tooltip> : button}
      {onMenu && (
        <IconButton className="more" size="small" aria-label={t('More about {name}', { name: file })} aria-haspopup="menu" onClick={onMenu} sx={{ position: 'absolute', right: 4, top: 4, p: 0, width: 32, height: 32, minWidth: 32, minHeight: 32, opacity: on ? 1 : 0, color: on ? 'primaryContainer.contrastText' : 'text.secondary', '@media (hover: none)': { opacity: 1 } }}>
          <MoreVertRounded sx={{ fontSize: 18 }} />
        </IconButton>
      )}
    </Box>
  );
}

/** The same as tabs: the screen that is chosen over them, what is shared, and files of one's own. */
export function FilesTabs({ name, files, end }) {
  const { project, view } = useProject();
  const { own, made } = filesOf(project);
  const chosen = useRef(null);
  useFocusBack(chosen);
  useEffect(() => void chosen.current?.scrollIntoView({ block: 'nearest', inline: 'center' }), []);
  const all = [{ name: view.screen, file: `${view.screen}.js` }, { name: 'shared', file: 'shared.js' }, ...own, ...made.filter((f) => f.name === name)];
  return (
    <Box data-over sx={{ display: 'flex', alignItems: 'center', flex: 'none', borderBottom: 1, borderColor: 'divider' }}>
      <Box component="nav" aria-label={t('Files')} sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 0.5, px: 1.5, py: 0.75, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        {all.map((f) => {
          const on = f.name === name;
          const mine = Object.hasOwn(project.files, f.name);
          return (
            <Box key={f.name} sx={{ display: 'flex', alignItems: 'center', flex: 'none', borderRadius: '12px', ...(on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}>
              <ButtonBase ref={on ? chosen : undefined} aria-current={on ? 'page' : undefined} onClick={() => on || files.open(f.name)} sx={{ minHeight: 40, pl: 1.75, pr: on && mine ? 0.5 : 1.75, borderRadius: '12px', fontSize: '0.875rem', fontWeight: on ? 600 : 500, ...(!on && { color: 'text.secondary' }) }}>
                {f.file}
              </ButtonBase>
              {on && mine && (
                <IconButton size="small" aria-label={t('More about {name}', { name: f.file })} aria-haspopup="menu" onClick={(e) => files.menu(e, f.name)} sx={{ width: 36, height: 40, color: 'inherit', borderRadius: '12px' }}>
                  <MoreVertRounded sx={{ fontSize: 18 }} />
                </IconButton>
              )}
            </Box>
          );
        })}
        <IconButton aria-label={t('New file')} onClick={files.create} sx={{ width: 40, height: 40, flex: 'none', color: 'primary.main' }}>
          <AddRounded sx={{ fontSize: 22 }} />
        </IconButton>
      </Box>
      {end && <Box sx={{ display: 'flex', flex: 'none', pr: 1 }}>{end}</Box>}
    </Box>
  );
}
