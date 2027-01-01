// A module that is being made: its tabs, what is over them in the app bar, and what opens from there.
import { lazy, Suspense, useEffect, useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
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
import { Icon, isTyping, Load, t, TopBar, undoKey } from 'notes-kit/react';
import { projectMenu } from './home/projectMenu.js';
import { useProblems } from './problems/useProblems.js';
import { ProjectProvider, useOpening, useProject } from './state/useProject.jsx';
import { Segments, ToolsPlace, useWide } from './ui/controls.jsx';

const LayoutTab = lazy(() => import('./layout/LayoutTab.jsx'));
const LogicTab = lazy(() => import('./logic/LogicTab.jsx'));
const WordsTab = lazy(() => import('./words/WordsTab.jsx'));
const DetailsTab = lazy(() => import('./details/DetailsTab.jsx'));
const PreviewFull = lazy(() => import('./preview/PreviewFull.jsx'));
const GuideBody = lazy(() => import('./guide/GuideBody.jsx'));

const TABS = [
  { value: 'layout', name: 'Layout', icon: DashboardCustomizeOutlined, Tab: LayoutTab },
  { value: 'logic', name: 'Logic', icon: ExtensionOutlined, Tab: LogicTab },
  { value: 'words', name: 'Words', icon: TranslateOutlined, Tab: WordsTab },
  { value: 'details', name: 'Details', icon: TuneOutlined, Tab: DetailsTab },
];

export function ProjectPage({ id }) {
  const opening = useOpening(id);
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
  const { project, view, setView, undo, redo, canUndo, canRedo } = open;
  const wide = useWide();
  const [tools, setTools] = useState(null);
  const problems = useProblems();
  const { Tab } = TABS.find((tab) => tab.value === view.tab);
  const pack = async () => open.show((await import('./pack/PackDialog.jsx')).PackDialog);
  const listProblems = async () => open.show((await import('./problems/ProblemsDialog.jsx')).ProblemsDialog);
  const over = view.guide != null ? 'guide' : view.preview ? 'preview' : null;

  // Ctrl+Z goes one way back in all of it: what is typed and moved here is in one history. (A dialog has its own fields.)
  useEffect(() => {
    const onKey = (e) => {
      const way = undoKey(e);
      if (!way || e.defaultPrevented || e.target.closest?.('[role=dialog]') || (isTyping(e) && e.target.closest('[data-own-undo]'))) return;
      e.preventDefault();
      if (way === 'undo') undo();
      else redo();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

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
      {over ? (
        <TopBar title={over === 'guide' ? t('Guide') : t('Try it')} depth={2} back={() => setView({ guide: null, preview: false })} />
      ) : (
        <TopBar title={project.name} menu={projectMenu(open)} menuLabel={t('This module')} actions={wide ? [a.undo, a.redo, p, a.pack, guide, a.preview] : [a.undo, a.preview, a.pack, p, guide, a.redo]} />
      )}
      <Box inert={!!over} sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 2.5 }, minHeight: wide ? 64 : 0, borderBottom: wide ? 1 : 0, borderColor: 'divider', flex: 'none' }}>
          {wide && <Segments label={t('Parts of the module')} value={view.tab} onChange={(tab) => setView({ tab })} options={TABS.map((tab) => ({ value: tab.value, label: t(tab.name), icon: tab.icon }))} />}
          <Box ref={setTools} sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0, justifyContent: wide ? 'flex-end' : 'space-between', py: wide ? 0 : 1, '&:empty': { display: 'none' } }} />
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <Suspense fallback={<Load from={{ loading: true }} />}>
            <Tab key={view.tab} />
          </Suspense>
        </Box>
        {!wide && <BottomTabs value={view.tab} onChange={(tab) => setView({ tab })} />}
      </Box>
      {over && (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 'appBar', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
          <Suspense fallback={<Load from={{ loading: true }} />}>{over === 'guide' ? <GuideBody at={view.guide} onGo={(at) => setView({ guide: at })} /> : <PreviewFull />}</Suspense>
        </Box>
      )}
    </ToolsPlace>
  );
}

const BottomTabs = ({ value, onChange }) => (
  <Box component="nav" aria-label={t('Parts of the module')} sx={{ display: 'flex', flex: 'none', borderTop: 1, borderColor: 'divider', pb: 'env(safe-area-inset-bottom)', bgcolor: 'background.default' }}>
    {TABS.map((tab) => {
      const on = tab.value === value;
      return (
        <ButtonBase key={tab.value} aria-current={on ? 'page' : undefined} onClick={() => onChange(tab.value)} sx={{ flex: 1, flexDirection: 'column', gap: 0.5, pt: 1, pb: 1, color: on ? 'text.primary' : 'text.secondary' }}>
          <Box sx={{ display: 'grid', placeItems: 'center', width: 56, height: 30, borderRadius: '15px', transition: 'background-color 200ms', ...(on && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}>
            <Icon of={tab.icon} sx={{ fontSize: 22 }} />
          </Box>
          <Typography variant="caption" sx={{ fontWeight: on ? 700 : 500, lineHeight: 1.3 }}>{t(tab.name)}</Typography>
        </ButtonBase>
      );
    })}
  </Box>
);
