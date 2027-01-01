// The module as it runs, beside the editor.
import { Box, ButtonBase, Typography } from '@mui/material';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import MoreVert from '@mui/icons-material/MoreVert';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import TranslateOutlined from '@mui/icons-material/TranslateOutlined';
import { openMenu, t } from 'notes-kit/react';
import { useProject } from '../state/useProject.jsx';
import { ToggleChip, ToolButton } from '../ui/controls.jsx';
import { LONG, languageName, shortName, written } from '../words/languages.js';
import { languageItems, otherItems } from './options.js';
import { OwnStrip } from './OwnStrip.jsx';
import { languagesOf } from './run.js';
import { Stage } from './Stage.jsx';
import { Under } from './Under.jsx';
import { usePreview } from './usePreview.js';

/** language, onLanguage(language): where the page around it chooses the language. Then the languages are under it, in the place of the box with the messages. */
export function PreviewPane({ sx, language, onLanguage }) {
  const { view, setView, project } = useProject();
  const preview = usePreview({ language, paused: view.guide != null, away: !!view.preview, alone: !!onLanguage });
  const { places, place, pick, set, look, player, lang } = preview;
  const dark = look.palette.mode === 'dark';
  const now = places.find((p) => p.id === place);
  const tool = { size: 'medium', sx: { width: 40, height: 40, minWidth: 40, minHeight: 40 } };
  return (
    <Box component="aside" aria-label={t('Preview')} sx={[{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, p: 2, pt: 1, gap: 1.5, bgcolor: 'action.hover' }, sx].flat()}>
      <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 48, mr: -1, flex: 'none' }}>
        {places.length > 1 ? (
          <ButtonBase
            aria-haspopup="menu"
            aria-label={t('Preview: {place}', { place: t(now.name) })}
            onClick={(e) => openMenu(e, places.map((p) => ({ label: t(p.name), checked: p.id === place, onPick: () => pick(p.id) })))}
            sx={{ flex: '0 1 auto', minWidth: 0, minHeight: 40, mr: 'auto', ml: -1, pl: 1, pr: 0.5, borderRadius: '12px', '&:hover': { bgcolor: 'action.hover' } }}
          >
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{t(now.name)}</Typography>
            <ExpandMore sx={{ fontSize: 20, color: 'text.secondary' }} />
          </ButtonBase>
        ) : (
          <Typography variant="body2" noWrap sx={{ flex: 1, fontWeight: 600 }}>{t('Preview')}</Typography>
        )}
        <ToolButton {...tool} icon={DarkModeOutlined} label={t('Dark')} on={dark} onClick={() => set({ dark: !dark })} />
        {!onLanguage && <ToolButton {...tool} icon={TranslateOutlined} label={t('Language: {name}', { name: languageName(lang) })} onClick={(e) => openMenu(e, languageItems(preview))} />}
        <ToolButton {...tool} icon={RefreshRounded} label={t('Start again')} onClick={() => player.again()} />
        <ToolButton {...tool} icon={OpenInFullRounded} label={t('Try it in full')} onClick={() => setView({ preview: true })} />
        <ToolButton {...tool} icon={MoreVert} label={t('More')} onClick={(e) => openMenu(e, () => otherItems(preview))} />
      </Box>
      <OwnStrip of={preview} />
      <Stage of={preview} onGo={setView} sx={{ flex: 1, borderRadius: '28px', boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.14)' }} />
      {onLanguage ? (
        <Box role="group" aria-label={t('Language')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, flex: 'none' }}>
          {languagesOf(project).filter((l) => l !== LONG || language === LONG).map((l) => (
            <ToggleChip key={l} lang={l === LONG ? undefined : l} on={l === lang} onClick={() => onLanguage(l)} sx={written(l)}>{shortName(l)}</ToggleChip>
          ))}
        </Box>
      ) : (
        <Under of={preview} onGo={setView} />
      )}
    </Box>
  );
}
