// The guide beside the code: it takes the place of the preview while it is open.
import { lazy, Suspense, useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import { animate, Load, t } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { ToolButton } from '../ui/controls.jsx';

const GuideBody = lazy(() => import('../guide/GuideBody.jsx'));

/** at: the entry that shows, '' for where it begins; over: lies over what is beside the editor, instead of beside it. */
export function GuideSide({ at, onGo, onClose, over }) {
  const { setView } = useProject();
  const node = useRef(null);
  useEffect(() => {
    animate(node.current, [{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
    // (What it covers can't be seen, so it can't be reached either.)
    const covered = over ? node.current.closest('[data-code-editor]')?.parentElement.nextElementSibling : null;
    if (!covered) return undefined;
    covered.inert = true;
    return () => (covered.inert = false);
  }, [over]);
  return (
    <Box
      ref={node}
      component="aside"
      aria-label={t('Guide')}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented || e.target.closest('input')) return;
        e.preventDefault();
        onClose();
      }}
      sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, bgcolor: 'background.default', borderLeft: 1, borderColor: 'divider', ...(over ? { position: 'absolute', zIndex: 4, top: 0, bottom: 0, left: '100%', width: 'min(400px, 32vw)' } : { width: 340, flex: 'none' }) }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: 'none', pl: 2.5, pr: 1, minHeight: 52 }}>
        <Typography component="h2" variant="subtitle2" sx={{ flex: 1, fontWeight: 600 }}>{t('Guide')}</Typography>
        <ToolButton label={t('Full screen')} icon={OpenInFullRounded} onClick={() => setView({ guide: at })} />
        <ToolButton label={t('Close')} icon={CloseRounded} onClick={onClose} />
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <Suspense fallback={<Load from={{ loading: true }} />}>
          <GuideBody at={at} onGo={onGo} compact />
        </Suspense>
      </Box>
    </Box>
  );
}
