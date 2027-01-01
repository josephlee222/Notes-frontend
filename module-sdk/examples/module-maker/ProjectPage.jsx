// A module that is being made: its tabs, what is over them in the app bar, and what opens from there.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Typography, useMediaQuery } from '@mui/material';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import RedoOutlined from '@mui/icons-material/RedoOutlined';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import { Icon, isTyping, Load, say, t, TopBar, undoKey } from 'notes-kit/react';
import { GuidePage } from './guide/GuidePage.jsx';
import { projectMenu } from './home/projectMenu.js';
import { useProblems } from './problems/useProblems.js';
import { readParts } from './state/parts.js';
import { ProjectProvider, useOpening, useProject } from './state/useProject.jsx';
import { arrive } from './ui/arrive.js';
import { BackPlace, Segments, ToolsPlace, useVeryWide, useWide } from './ui/controls.jsx';

const LayoutTab = lazy(() => import('./layout/LayoutTab.jsx'));
const LogicTab = lazy(() => import('./logic/LogicTab.jsx'));
const WordsTab = lazy(() => import('./words/WordsTab.jsx'));
const DetailsTab = lazy(() => import('./details/DetailsTab.jsx'));
const PreviewFull = lazy(() => import('./preview/PreviewFull.jsx'));

const TABS = [
  { value: 'layout', name: () => t('Layout'), icon: DashboardCustomizeOutlined, Tab: LayoutTab },
  { value: 'logic', name: () => t('Logic'), icon: ExtensionOutlined, Tab: LogicTab },
  { value: 'words', name: () => t('Words'), icon: TranslateOutlined, Tab: WordsTab },
  { value: 'details', name: () => t('Details'), icon: TuneOutlined, Tab: DetailsTab },
];

export function ProjectPage({ id }) {
  const opening = useOpening(id);
  useEffect(() => void readParts(), []);
  return (
    <>
      {!opening.value && <TopBar title={t('Module maker')} />}
      <Load from={{ loading: opening.loading, error: opening.error, reload: opening.retry }}>
        {() => (
          <ProjectProvider key={id} value={opening.value}>
            <Inside />
          </ProjectProvider>
        )}
      </Load>
    </>
  );
}

function Inside() {
  const open = useProject();
  const { project, view, setView, canUndo, canRedo } = open;
  // (What changes then may be anywhere on the page: who can't see it hears that something did.)
  const undo = () => canUndo && (open.undo(), say(t('Undone')));
  const redo = () => canRedo && (open.redo(), say(t('Done again')));
  const wide = useWide();
  const sideways = useMediaQuery('(max-height: 480px) and (min-width: 640px)', { noSsr: true }) && !wide; // a phone: no height to give away to a bar at the bottom
  const beside = useVeryWide() && (view.tab === 'logic' || view.tab === 'words'); // the preview is there already
  const [tools, setTools] = useState(null);
  const problems = useProblems();
  const { Tab } = TABS.find((tab) => tab.value === view.tab);
  const pack = async () => open.show((await import('./pack/PackDialog.jsx')).PackDialog);
  const listProblems = async () => open.show((await import('./problems/ProblemsDialog.jsx')).ProblemsDialog);
  const over = view.guide != null ? 'guide' : view.preview ? 'preview' : null;
  const [closeFirst, setCloseFirst] = useState(null); // what Back does instead of leaving, see useBackCloses. (The app only keeps a step to go back for a bar that changes: the label does.)

  // Ctrl+Z goes one way back in all of it: what is typed and moved here is in one history. (A dialog has its own fields.)
  useEffect(() => {
    const onKey = (e) => {
      // (Selecting everything is for what is in a field, not for the names of the buttons.)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'a' && !isTyping(e) && !over) return void e.preventDefault();
      const way = undoKey(e);
      if (!way || e.defaultPrevented || e.target.closest?.('[role=dialog]') || (isTyping(e) && e.target.closest('[data-own-undo]'))) return;
      e.preventDefault();
      if (way === 'undo') undo();
      else redo();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  // What had the focus has it again once nothing is over it. (On a phone a field would bring up the keys.)
  const had = useRef(null);
  useEffect(() => {
    if (!over && document.activeElement === document.body && had.current?.isConnected && !(isTyping({ target: had.current }) && matchMedia('(pointer: coarse)').matches)) had.current.focus({ preventScroll: true });
  }, [over]);

  // Something on the page led to another tab, and is gone with the one before.
  const first = useRef(view.tab);
  useEffect(() => {
    if (first.current !== view.tab) arrive();
    first.current = view.tab;
  }, [view.tab]);

  const count = problems.filter((p) => p.level !== 'hint').length;
  const actions = {
    undo: { id: 'undo', icon: UndoOutlined, label: t('Undo'), disabled: !canUndo, stay: true, onPress: undo },
    redo: { id: 'redo', icon: RedoOutlined, label: t('Redo'), disabled: !canRedo, stay: true, onPress: redo },
    preview: { id: 'preview', icon: PlayArrowOutlined, label: t('Try it'), onPress: () => setView({ preview: true }) },
    problems: { id: 'problems', icon: ErrorOutlineOutlined, label: t('What to look at'), badge: count || undefined, onPress: listProblems },
    guide: { id: 'guide', icon: MenuBookOutlined, label: t('Guide'), onPress: () => setView({ guide: '' }) },
    pack: { id: 'pack', icon: Inventory2Outlined, label: t('Pack'), onPress: pack },
  };
  const { problems: p, guide, ...a } = actions;
  return (
    <ToolsPlace value={tools}>
      {/* (What is over it has a bar of its own.) */}
      {!over && (
        <TopBar title={project.name} menu={projectMenu(open)} menuLabel={closeFirst ? t('Menu of this module') : t('This module')} back={closeFirst || undefined} actions={wide ? [a.undo, a.redo, p, guide, a.pack] : [a.undo, a.preview, a.pack, p, guide, a.redo]} />
      )}
      <Box inert={!!over} onFocus={(e) => (had.current = e.target)} sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box data-over sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 2.5 }, minHeight: wide ? 64 : sideways ? 56 : 0, borderBottom: wide ? 1 : 0, borderColor: 'divider', flex: 'none' }}>
          {(wide || sideways) && <Segments label={t('Parts of the module')} value={view.tab} onChange={(tab) => setView({ tab })} options={TABS.map((tab) => ({ value: tab.value, [wide ? 'label' : 'name']: tab.name(), icon: tab.icon }))} sx={{ flex: 'none' }} />}
          <Box ref={setTools} sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0, justifyContent: wide ? 'flex-end' : 'space-between', py: wide ? 0 : 1, '&:empty': { display: 'none' } }} />
          {wide && !beside && (
            <Button variant="contained" disableElevation startIcon={<PlayArrowOutlined />} onClick={actions.preview.onPress} sx={{ flex: 'none', ml: 'auto', px: 2, borderRadius: '12px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&:hover': { bgcolor: 'primaryContainer.main', filter: 'brightness(0.97)' } }}>
              {t('Try it')}
            </Button>
          )}
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <BackPlace value={setCloseFirst}>
            <Suspense fallback={<Load from={{ loading: true }} />}>
              <Tab key={view.tab} />
            </Suspense>
          </BackPlace>
        </Box>
        {!wide && !sideways && <BottomTabs value={view.tab} onChange={(tab) => setView({ tab })} under={!!over} />}
      </Box>
      {over === 'guide' && <GuidePage at={view.guide} under={2} leave={() => setView({ guide: null })} />}
      {over === 'preview' && (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 'appBar', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
          <Suspense fallback={<Load from={{ loading: true }} />}>
            <PreviewFull />
          </Suspense>
        </Box>
      )}
    </ToolsPlace>
  );
}

// (The app leaves room for the home bar of an iPhone under a module's page, so none is left here or under what opens from below.)
function BottomTabs({ value, onChange, under }) {
  // A phone held sideways, or with its keyboard open: the names stand beside the icons then, and while one writes there are no tabs, so that what is written has the room.
  const low = useMediaQuery('(max-height: 480px)', { noSsr: true });
  const flat = useMediaQuery('(min-width: 560px)', { noSsr: true }) && low;
  const writing = useWriting();
  const gone = low && writing;
  const nav = useRef(null);
  // (A message from below stands over them, as the kit does it with a round button. under: something lies over all of it.)
  useLayoutEffect(() => {
    if (gone || under) return undefined;
    const root = document.documentElement.style;
    root.setProperty('--fab', `${nav.current.offsetHeight}px`);
    return () => void root.removeProperty('--fab');
  }, [gone, flat, under]);
  return (
    <Box ref={nav} component="nav" aria-label={t('Parts of the module')} sx={{ display: gone ? 'none' : 'flex', flex: 'none', borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}>
      {TABS.map((tab) => {
        const on = tab.value === value;
        return (
          <ButtonBase key={tab.value} aria-current={on ? 'page' : undefined} onClick={() => onChange(tab.value)} sx={{ flex: 1, flexDirection: flat ? 'row' : 'column', gap: flat ? 1 : 0.5, pt: flat ? 0.5 : 1, pb: flat ? 0.5 : 1, minHeight: 40, color: on ? 'text.primary' : 'text.secondary' }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: flat ? 44 : 56, height: 30, borderRadius: '15px', transition: 'background-color 200ms', ...(on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}>
              <Icon of={tab.icon} sx={{ fontSize: 22 }} />
            </Box>
            <Typography variant="caption" sx={{ fontWeight: on ? 700 : 500, lineHeight: 1.3 }}>{tab.name()}</Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
/** Whether the cursor is in something to write in. (It ends a moment later, so that nothing moves away under the finger that presses elsewhere.) */
function useWriting() {
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    let timer = 0;
    const look = () => {
      clearTimeout(timer);
      const at = document.activeElement;
      const on = isTyping({ target: at }) && at.matches('input, textarea, [contenteditable]');
      if (on) setWriting(true);
      else timer = setTimeout(() => setWriting(false), 300);
    };
    const later = () => setTimeout(look);
    addEventListener('focusin', look);
    addEventListener('focusout', later);
    return () => {
      clearTimeout(timer);
      removeEventListener('focusin', look);
      removeEventListener('focusout', later);
    };
  }, []);
  return writing;
}
