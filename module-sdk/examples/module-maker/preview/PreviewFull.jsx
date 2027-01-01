// The module as people get it: the whole page on a phone, and on a computer as wide as it is there or as narrow as on a phone.
import { Box, useMediaQuery } from '@mui/material';
import ComputerOutlined from '@mui/icons-material/ComputerOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import SmartphoneOutlined from '@mui/icons-material/SmartphoneOutlined';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import { t, TopBar } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { Segments, ToggleChip, useWide } from '../ui/controls.jsx';
import { useWriting } from '../ui/useWriting.js';
import { languageName } from '../words/languages.js';
import { languageItems, otherItems } from './options.js';
import { OwnStrip } from './OwnStrip.jsx';
import { Stage } from './Stage.jsx';
import { Under } from './Under.jsx';
import { usePreview } from './usePreview.js';

// With the keyboard open what one writes in needs all of it: the module, or the box under it.
const LOW = '@media (max-height: 420px)';
const TIGHT = '(max-height: 560px)';

export default function PreviewFull() {
  const { setView } = useProject();
  const preview = usePreview({});
  const { places, place, pick, set, settings, look, player, lang } = preview;
  const roomy = useWide();
  const dark = look.palette.mode === 'dark';
  const phone = !roomy || settings.size === 'phone';
  const sideways = useMediaQuery('(max-height: 480px) and (min-width: 640px)', { noSsr: true });
  const beside = (roomy && phone) || sideways; // the box: under it there wouldn't be much of a phone left
  const writing = useWriting() && !roomy && !beside; // in the box: what one writes in the module is in its own frame
  const alone = useMediaQuery(TIGHT, { noSsr: true }) && writing;
  return (
    <>
      <TopBar
        title={t('Try it')}
        depth={2}
        back={() => setView({ preview: false })}
        menu={otherItems(preview)}
        menuLabel={t('How to try it')}
        actions={[
          { id: 'dark', icon: DarkModeOutlined, label: t('Dark'), on: dark, stay: true, onPress: () => set({ dark: !dark }) },
          { id: 'language', icon: TranslateOutlined, label: t('Language: {name}', { name: languageName(lang) }), menu: languageItems(preview) },
          { id: 'again', icon: RefreshRounded, label: t('Start again'), stay: true, onPress: () => player.again() },
        ]}
      />
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1.5, p: { xs: 1.5, sm: 2.5 }, pt: { xs: 1, sm: 1.5 }, [LOW]: { pt: 0.5, pb: 0.5 } }}>
        {(places.length > 1 || roomy) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 'none' }}>
            {places.length > 1 && (
              <Box role="group" aria-label={t('Where it shows')} sx={{ display: 'flex', gap: 1, overflowX: 'auto', mx: { xs: -1.5, sm: 0 }, px: { xs: 1.5, sm: 0 }, py: '2px', scrollbarWidth: 'none' }}>
                {places.map((p) => <ToggleChip key={p.id} on={p.id === place} onClick={() => pick(p.id)} sx={{ minHeight: 40 }}>{t(p.name)}</ToggleChip>)}
              </Box>
            )}
            {roomy && (
              <Segments
                small
                label={t('How wide')}
                value={settings.size}
                onChange={(size) => set({ size })}
                options={[{ value: 'phone', label: t('Phone'), icon: SmartphoneOutlined }, { value: 'computer', label: t('Computer'), icon: ComputerOutlined }]}
                sx={{ ml: 'auto' }}
              />
            )}
          </Box>
        )}
        <OwnStrip of={preview} />
        {/* (The same two in both directions: a frame that is put elsewhere would start again.) */}
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: beside ? 'row' : 'column', gap: beside ? 2.5 : alone ? 0 : 1.5 }}>
          <Stage
            of={preview}
            wide={!phone}
            onGo={setView}
            sx={{ flex: 1, width: 1, mx: 'auto', maxWidth: beside && roomy ? 400 : 'none', maxHeight: beside ? 860 : 'none', borderRadius: roomy && !phone ? '20px' : '28px', border: 1, borderColor: 'divider', ...(alone && { flex: 'none', height: 0, border: 0 }), ...(roomy && { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.12)' }) }}
          />
          <Under of={preview} onGo={setView} height="clamp(112px, 24vh, 220px)" fill={beside || alone} sx={beside ? { width: '36%', maxWidth: 440 } : alone ? { flex: 1, minHeight: 0 } : writing ? {} : { [LOW]: { display: 'none' } }} />
        </Box>
      </Box>
    </>
  );
}
