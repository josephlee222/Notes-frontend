// The planner: the parts there are, the screen as people will see it, and what can be set about the part that is selected.
import { useEffect, useRef, useState } from 'react';
import { Box, Button, Drawer, GlobalStyles, Typography, useMediaQuery } from '@mui/material';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import DesktopWindowsOutlined from '@mui/icons-material/DesktopWindowsOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined';
import { darken, useTheme } from '@mui/material/styles';
import { isComposing, t } from 'notes-kit/react';
import { placeOfScreen } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { Grip, Segments, ToolButton, Tools, useBackCloses, useVeryWide, useWide } from '../ui/controls.jsx';
import { ScreenPicker } from '../ui/ScreenPicker.jsx';
import { Canvas } from './Canvas.jsx';
import { Ghost } from './Ghost.jsx';
import { Outline } from './Outline.jsx';
import { PartBar } from './PartBar.jsx';
import { PartsList } from './PartsList.jsx';
import { PhoneSheet, SIDE, useSideways } from './PhoneSheet.jsx';
import { leaveEdit, PlannerProvider, useDragging, usePlanner } from './Planner.jsx';
import { Properties } from './Properties.jsx';

// How the planner was looked at last, while the page is open: other tabs take its place meanwhile.
const kept = { left: 'parts', wide: false, dark: null };
function useKept(key) {
  const [value, set] = useState(kept[key]);
  return [value, (next) => set((kept[key] = next))];
}
const dragging = <GlobalStyles styles={{ 'html[data-dragging], html[data-dragging] *': { cursor: 'grabbing !important', userSelect: 'none !important', WebkitUserSelect: 'none !important' } }} />;

export default function LayoutTab() {
  const wide = useWide();
  return (
    <PlannerProvider>
      {dragging}
      {wide ? <OnComputer /> : <OnPhone />}
      <Ghost />
    </PlannerProvider>
  );
}

const WIDTHS = () => [{ value: false, name: t('Phone'), icon: SmartphoneOutlined }, { value: true, name: t('Computer'), icon: DesktopWindowsOutlined }];
const COLOURS = () => [{ value: false, name: t('Light'), icon: LightModeOutlined }, { value: true, name: t('Dark'), icon: DarkModeOutlined }];
const column = { flex: 'none', overflowY: 'auto', overscrollBehavior: 'contain', minHeight: 0 };

function OnComputer() {
  const roomy = useVeryWide();
  const { palette, look } = useTheme();
  const isDark = palette.mode === 'dark';
  const [left, setLeft] = useKept('left');
  const [asWide, setAsWide] = useKept('wide');
  const [dark, setDark] = useKept('dark');
  const { project, screen } = usePlanner();
  const place = placeOfScreen(project, screen);
  // (Nothing is darker than a black page: there it is lighter.)
  const ground = isDark && look.black ? palette.surface.search : darken(palette.background.default, isDark ? 0.357 : 0.053);
  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
      <Tools><ScreenPicker /></Tools>
      <Box sx={{ ...column, width: roomy ? 272 : 212, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRight: 1, borderColor: 'divider' }}>
        <Box sx={{ px: 2, pt: 2, pb: 1.5, flex: 'none' }}>
          <Segments small label={t('Left panel')} value={left} onChange={setLeft} options={[{ value: 'parts', label: t('Components') }, { value: 'outline', label: t('Outline') }]} />
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', pl: 2, pr: 1.5, pt: 0.25 }}>{left === 'parts' ? <PartsList tall={!roomy} /> : <Outline />}</Box>
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, position: 'relative', display: 'flex', flexDirection: 'column', bgcolor: ground }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, pt: 2, pb: 1.5, flex: 'none' }}>
          {(place === 'page' || place === 'block') && <Segments small label={t('Width')} value={asWide} onChange={setAsWide} options={WIDTHS()} />}
          <Segments small label={t('Theme')} value={dark ?? isDark} onChange={setDark} options={COLOURS()} />
        </Box>
        <Canvas wide={asWide} dark={dark ?? isDark} />
        <PartBar />
      </Box>
      <Box onKeyDown={(e) => e.key === 'Escape' && !e.defaultPrevented && !isComposing(e) && leaveEdit()} sx={{ ...column, width: roomy ? 312 : 288, borderLeft: 1, borderColor: 'divider' }}>
        <Properties />
      </Box>
    </Box>
  );
}

function OnPhone() {
  const isDark = useTheme().palette.mode === 'dark';
  const { selected, screen, select } = usePlanner();
  const [sheet, setSheet] = useState(null); // 'parts' or 'outline'
  const [dark, setDark] = useKept('dark');
  const [about, setAbout] = useState(null); // the screen whose own settings show
  const [below, setBelow] = useState(0);
  const now = useDragging();
  const narrow = useMediaQuery('(max-width: 479px)', { noSsr: true });
  const { view } = useProject();
  const covered = view.preview || view.guide != null; // (the sheet is not on the page but over it: it would lie on the preview and on the guide, too)
  const shown = (!!selected || about === screen) && !covered;
  const sideways = useSideways();
  const close = () => {
    setAbout(null);
    select(null);
  };
  useBackCloses(shown && !sheet, close);
  const picked = (name) => {
    setSheet(null);
    setAbout(name ? null : screen);
  };
  const look = dark ?? isDark;
  return (
    <>
      <Tools>
        <ScreenPicker slim />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, ml: 'auto', flex: 'none' }}>
          <ToolButton icon={look ? LightModeOutlined : DarkModeOutlined} label={look ? t('Light theme') : t('Dark theme')} onClick={() => setDark(!look)} />
          <ToolButton icon={AccountTreeOutlined} label={t('Outline')} onClick={() => setSheet('outline')} />
          <Button startIcon={<AddRounded />} aria-label={t('Add component')} onClick={() => setSheet('parts')} sx={{ ml: 0.5, px: 1.75, borderRadius: '12px', whiteSpace: 'nowrap', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&:hover': { bgcolor: 'primaryContainer.main' }, '& .MuiButton-startIcon': { mr: 0.75 } }}>
            {narrow ? t('Add') : t('Add component')}
          </Button>
        </Box>
      </Tools>
      <Canvas bare dark={look} below={below} onScreen={() => setAbout(screen)} sx={{ borderTop: 1, borderColor: 'divider', mr: sideways && shown && !sheet ? `${SIDE}px` : 0 }} />
      <PhoneSheet open={shown && !sheet} onClose={close} onHeight={setBelow} />
      <LowSheet open={!!sheet} title={sheet === 'outline' ? t('Outline') : t('Add component')} away={!!now} onClose={() => setSheet(null)}>
        {sheet === 'outline' ? <Outline onPicked={picked} /> : <PartsList tall search={false} onAdded={() => setSheet(null)} />}
      </LowSheet>
    </>
  );
}

/** A sheet from below that makes way while something is dragged out of it, and is gone when that is over. */
function LowSheet({ open, title, away, onClose, children }) {
  const was = useRef(false);
  const [shown, setShown] = useState({ title, children });
  useEffect(() => {
    if (was.current && !away) onClose();
    was.current = away;
  });
  if (open && (shown.title !== title || shown.children !== children)) setShown({ title, children }); // (it keeps what it had while it slides away)
  const gone = away && { visibility: 'hidden !important', opacity: '0 !important' };
  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      slotProps={{ backdrop: { sx: { transition: 'opacity 150ms', ...gone } }, paper: { role: 'dialog', 'aria-modal': true, 'aria-label': title, sx: { maxHeight: '82dvh', borderRadius: '24px 24px 0 0', transition: 'opacity 150ms', ...gone } } }}
    >
      <Grip open={open} onClose={onClose} />
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, pb: 0.5, flex: 'none' }}>
        <Typography component="h2" sx={{ flex: 1, fontSize: '1.125rem', fontWeight: 600 }}>{shown.title}</Typography>
        <ToolButton icon={CloseRounded} label={t('Close')} onClick={onClose} />
      </Box>
      <Box sx={{ overflowY: 'auto', overscrollBehavior: 'contain', px: 2, pb: 2, flex: 1, minHeight: 0 }}>{shown.children}</Box>
    </Drawer>
  );
}
