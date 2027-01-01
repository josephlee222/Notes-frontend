// The box under the preview: what the module said, its data as it is just now, and each step as it runs. One of them at a time and all equally high, so that nothing moves when another one is chosen.
import { lazy, Suspense, useId } from 'react';
import { Box, ButtonBase, Collapse } from '@mui/material';
import DeleteSweepOutlined from '@mui/icons-material/DeleteSweepOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { reduced, t, tn } from 'notes-kit/react';
import { goByArrows } from '../ui/arrows.js';
import { ToolButton } from '../ui/controls.jsx';
import { runs } from '../ui/runs.js';
import { Messages } from './Messages.jsx';
import { useEvents, useLog } from './store.js';

const LiveData = lazy(() => import('../data/Live.jsx').then((m) => ({ default: m.LiveData })));
const Steps = lazy(() => import('./Steps.jsx').then((m) => ({ default: m.Steps })));
const TABS = [
  { id: 'messages', name: () => t('Messages'), Shows: Messages },
  { id: 'data', name: () => t('Data'), Shows: LiveData },
  { id: 'steps', name: () => t('See it run'), Shows: Steps },
];

/** Each tab shows one element, which is as high as the box and moves in it. height: of what shows when it is open; fill: as high as there is room. onGo(fields): to the place in the editor. */
export function Under({ of, onGo, height = 'clamp(88px, 19vh, 176px)', fill = false, sx }) {
  const { store, settings, set } = of;
  const id = useId();
  const rows = useLog(store.log);
  const errors = store.log.errors;
  const open = settings.shown;
  const { Shows, id: chosen } = TABS.find((tab) => tab.id === settings.tab) || TABS[0];
  const events = useEvents(store);
  const clear = (chosen === 'messages' && rows.length > 0 && store.log.clear) || (chosen === 'steps' && events.length > 0 && store.trace.clear);
  return (
    <Box sx={[{ flex: 'none', borderRadius: '16px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden', ...(fill && { display: 'flex', flexDirection: 'column', alignSelf: open ? 'stretch' : 'flex-start' }) }, sx].flat()}>
      <Box sx={{ containerType: 'inline-size', flex: 'none', mx: 0.75, boxShadow: (th) => (open ? `inset 0 -1px ${th.palette.divider}` : 'none') }}>
        <Box sx={{ display: 'flex', alignItems: 'center', height: 44 }}>
          <Box role="tablist" aria-label={t('While it runs')} onKeyDown={(e) => goByArrows(e, '[role=tab]')?.click()} sx={{ flex: 1, minWidth: 0, display: 'flex', overflowX: 'auto', scrollbarWidth: 'none' }}>
            {TABS.map(({ id: tab, name }) => {
              const on = open && tab === chosen;
              return (
                <ButtonBase
                  key={tab}
                  role="tab"
                  id={`${id}-${tab}`}
                  aria-selected={tab === chosen}
                  aria-controls={`${id}-shows`}
                  tabIndex={tab === chosen ? 0 : -1}
                  onClick={() => set({ tab, shown: true })}
                  sx={{
                    ...{ flex: 'none', height: 44, px: 1.5, gap: 1, fontSize: '0.8125rem', fontWeight: 600, whiteSpace: 'nowrap', color: on ? 'text.primary' : 'text.secondary', '--focus-offset': '-3px' },
                    '&::after': { content: '""', position: 'absolute', inset: 'auto 0 0', height: '2px', bgcolor: 'primary.main', transform: on ? 'none' : 'scaleX(0)', transition: reduced() ? 'none' : 'transform 200ms' },
                  }}
                >
                  {name()}
                  {tab === 'messages' && errors > 0 && (
                    <Box component="span" aria-label={tn(errors, '{n} mistake', '{n} mistakes')} sx={{ minWidth: 20, px: 0.75, borderRadius: '10px', bgcolor: 'error.main', color: 'background.paper', fontSize: '0.75rem', fontWeight: 700, lineHeight: '20px', textAlign: 'center' }}>{errors > 99 ? '99+' : errors}</Box>
                  )}
                  {tab === 'steps' && settings.steps && !on && <Box component="span" role="img" aria-label={t('On')} sx={{ width: 8, height: 8, ml: -0.25, borderRadius: '50%', bgcolor: (th) => runs(th.palette) }} />}
                </ButtonBase>
              );
            })}
          </Box>
          {/* (In a narrow one the names need the room. The menu has it, too.) */}
          {open && clear && <ToolButton icon={DeleteSweepOutlined} label={t('Clear')} onClick={clear} sx={{ flex: 'none', '@container (max-width: 345px)': { display: 'none' } }} />}
          <ToolButton icon={ExpandMore} label={open ? t('Close') : t('Open')} aria-expanded={open} aria-controls={`${id}-shows`} onClick={() => set({ shown: !open })} sx={{ flex: 'none', '& svg': { transform: open ? 'none' : 'rotate(180deg)', transition: reduced() ? 'none' : 'transform 200ms' } }} />
        </Box>
      </Box>
      <Collapse in={open} mountOnEnter timeout={fill ? 0 : 200} sx={fill && open ? { flex: 1, minHeight: 0, '& .MuiCollapse-wrapper, & .MuiCollapse-wrapperInner': { height: 1 } } : undefined}>
        <Box role="tabpanel" id={`${id}-shows`} aria-labelledby={`${id}-${chosen}`} sx={{ height: fill ? 1 : height, '& > *': { height: 1, overflowY: 'auto', overscrollBehavior: 'contain', position: 'relative', pb: 1 } }}>
          <Suspense fallback={null}>
            <Shows of={of} onGo={onGo} />
          </Suspense>
        </Box>
      </Collapse>
    </Box>
  );
}
