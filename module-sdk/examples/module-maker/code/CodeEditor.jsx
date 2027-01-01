// The code of a screen, of the shared functions or of a file. useEditor.js ties CodeMirror to the project; this is what stands around it.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Button, IconButton, Typography, useMediaQuery } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { openSearchPanel } from '@codemirror/search';
import { t } from 'notes-kit/react';
import { RunsAway } from '../logic/RunsAway.jsx';
import { setLogic } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { useVeryWide, useWide } from '../ui/controls.jsx';
import { codeIn, fileOf, isMade } from './files.js';
import { FilesColumn, FilesTabs, useFiles } from './Files.jsx';
import { GuideSide } from './GuideSide.jsx';
import { memoryOf, remember } from './memory.js';
import { SearchPanel } from './SearchPanel.jsx';
import { showLine } from './setup.js';
import { exampleFor } from './snippets.js';
import { ProblemRow, SignRow, StatusLine, usePieces } from './StatusLine.jsx';
import { useEditor } from './useEditor.js';
import { useRuns } from './useRuns.js';

/** name: a screen, 'shared' or a file ('week.js'); readOnly: the code that blocks made. */
export default function CodeEditor({ name, readOnly: fromBlocks = false }) {
  const open = useProject();
  const { project, view: shown, setView, key, change } = open;
  const wide = useWide();
  const roomy = useVeryWide();
  const touch = useMediaQuery('(pointer: coarse)', { noSsr: true });
  const [guide, setGuide] = useState(() => memoryOf(key).guide); // what the guide beside the code shows, or null
  const files = useFiles();
  const made = isMade(project, name);
  const readOnly = fromBlocks || made;
  const isCode = name.endsWith('.js') || !name.includes('.');

  const showGuide = useCallback(
    (id) => {
      if (!wide) return void setView({ guide: id ?? '' });
      remember(key, { guide: id });
      setGuide(id);
    },
    [wide, key, setView],
  );
  const { host, view, world, status, panel } = useEditor({ open, name, readOnly, touch, wrap: !wide, hint: () => hintOf(readOnly ? '' : exampleFor(project, name)), onGuide: showGuide });
  const pieces = usePieces({ view, world, name });
  const there = useRuns({ view, name, projectKey: key });

  // Somewhere led here: to a line.
  const { reveal } = shown;
  useEffect(() => {
    if (!view || !reveal) return;
    if (reveal.line) {
      showLine(view, reveal.line, reveal.column);
      if (!touch) view.focus();
      setView({ reveal: null });
    } else if (reveal.block) setView({ asCode: false }); // (That is for the blocks.)
  }, [view, reveal, touch, setView]);
  useEffect(() => {
    if (!view || memoryOf(key).focus !== 'editor') return;
    remember(key, { focus: null });
    view.focus();
  }, [view, key]);
  // A file that is gone (Undo, say): back to the screen.
  const gone = made && !codeIn(project, name);
  useEffect(() => void (gone && setView({ logic: null })), [gone, setView]);

  const nothingYet = fromBlocks && !codeIn(project, name);
  const start = () => {
    remember(key, { focus: 'editor' });
    setView({ asCode: false });
    change((p) => setLogic(p, name, { use: 'code', text: '' }));
  };
  const beside = guide != null && wide;
  const column = wide && (!beside || roomy);
  return (
    <Box data-code-editor sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      {column && <FilesColumn name={name} files={files} onGuide={() => showGuide(guide || '')} />}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {!column && (
          <FilesTabs
            name={name}
            files={files}
            end={
              !wide && (
                <>
                  <IconButton aria-label={t('Find')} onClick={() => openSearchPanel(view)} sx={{ width: 40, height: 44 }}><SearchRounded sx={{ fontSize: 22 }} /></IconButton>
                  {!readOnly && isCode && <IconButton aria-label={t('Insert')} aria-haspopup="menu" onClick={pieces} sx={{ width: 40, height: 44 }}><AddRounded sx={{ fontSize: 24, border: 2, borderRadius: '8px', p: '1px', transform: 'scale(0.85)' }} /></IconButton>}
                </>
              )
            }
          />
        )}
        {made && !gone && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2.5, py: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'action.hover', color: 'text.secondary' }}>
            <LockOutlined sx={{ fontSize: 18 }} />
            <Typography variant="body2">{t('The maker writes this file, so it is only to read.')}</Typography>
          </Box>
        )}
        <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
          <Box ref={host} sx={{ position: 'absolute', inset: 0, ...(nothingYet && { visibility: 'hidden' }) }} />
          {nothingYet && <NothingYet onStart={start} onBlocks={() => setView({ asCode: false })} onGuide={() => showGuide('when')} />}
          {view && roomy && <RunsAway file={fileOf(name)} there={there} />}
        </Box>
        {view && wide && <StatusLine {...{ view, world, status, name, readOnly, isCode }} guide={beside} onGuide={() => showGuide(beside ? null : '')} />}
        {view && !wide && !readOnly && isCode && <ProblemRow view={view} status={status} />}
        {view && !wide && touch && !readOnly && <SignRow view={view} world={world} />}
      </Box>
      {beside && <GuideSide at={guide} onGo={showGuide} onClose={() => (showGuide(null), view?.focus())} over={roomy} />}
      {panel && view && createPortal(<SearchPanel view={view} readOnly={readOnly} status={status} />, panel)}
    </Box>
  );
}

/** The example that stands in a file with nothing in it. */
function hintOf(text) {
  const node = document.createElement('span');
  node.textContent = text;
  return node;
}

/** No blocks, so no code either: what one can do about that. */
const NothingYet = ({ onStart, onBlocks, onGuide }) => (
  <Box sx={{ position: 'absolute', inset: 0, overflowY: 'auto', display: 'grid', placeContent: 'safe center', justifyItems: 'center', textAlign: 'center', gap: 1, px: 3, py: 4 }}>
    <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>{t('Nothing happens here yet')}</Typography>
    <Typography variant="body2" color="textSecondary" sx={{ maxWidth: 380 }}>{t('Write code for it, or put blocks together and read here what they say as code.')}</Typography>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 1.5 }}>
      <Button variant="contained" disableElevation startIcon={<EditOutlined />} onClick={onStart}>{t('Write code')}</Button>
      <Button color="inherit" onClick={onBlocks}>{t('Use blocks')}</Button>
      <Button startIcon={<MenuBookOutlined />} onClick={onGuide}>{t('Guide')}</Button>
    </Box>
  </Box>
);
