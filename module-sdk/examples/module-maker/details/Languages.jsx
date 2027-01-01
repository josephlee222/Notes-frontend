// The language that the module is written in, and those that it is translated into. The translations themselves are in the tab Words.
import { useMemo } from 'react';
import { Box, Button, LinearProgress, Switch, Typography } from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { percent, t } from 'notes-kit/react';
import { LANGUAGES, setFields } from '../model/project.js';
import { progressOf, textsOf } from '../model/words.js';
import { useProject } from '../state/useProject.jsx';
import { PickInput } from '../ui/controls.jsx';
import { languageName } from '../words/languages.js';
import { Lines } from './Section.jsx';

/** It is written in another one: the one until now may be wanted as a translation. */
function writtenIn(project, language) {
  const wanted = new Set([...project.languages, project.language]);
  wanted.delete(language);
  return setFields(project, { language, languages: LANGUAGES.filter((l) => wanted.has(l)) });
}

export function Languages() {
  const { project, change, setView } = useProject();
  const progress = useMemo(() => {
    const texts = textsOf(project);
    return Object.fromEntries(project.languages.map((l) => [l, progressOf(project, l, texts)]));
  }, [project]);
  const turn = (language, on) => change((p) => setFields(p, { languages: LANGUAGES.filter((l) => (l === language ? on : p.languages.includes(l))) }));
  return (
    <>
      <PickInput
        label={t('Written in')}
        help={t('The language of the texts in your layout, blocks and code. This only says which one it is, it changes no text.')}
        value={project.language}
        onChange={(language) => change((p) => writtenIn(p, language))}
        options={LANGUAGES.map((l) => ({ value: l, label: languageName(l) }))}
        sx={{ maxWidth: 320, mb: 2 }}
      />
      <Lines aria-label={t('Translated into')}>
        {LANGUAGES.filter((l) => l !== project.language).map((l) => {
          const own = progress[l];
          const share = own ? (own.total ? own.done / own.total : 1) : 0;
          return (
            <Box component="li" key={l}>
              <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 2, pl: 2, pr: 1.25, minHeight: 60, cursor: 'pointer' }}>
                <Typography id={`language-${l}`} lang={l} variant="body2" sx={{ fontWeight: 600, width: 96, flex: 'none' }}>{languageName(l)}</Typography>
                <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1.5, opacity: own ? 1 : 0, transition: 'opacity 200ms' }}>
                  <LinearProgress aria-hidden variant="determinate" value={share * 100} sx={{ flex: 1, maxWidth: 220, height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 3, bgcolor: 'accent.main' } }} />
                  <Typography variant="caption" color="textSecondary" sx={{ minWidth: 40, fontVariantNumeric: 'tabular-nums' }}>{own ? percent(Math.floor(share * 100) / 100) : ''}</Typography>
                </Box>
                <Switch checked={!!own} onChange={(e) => turn(l, e.target.checked)} slotProps={{ input: { 'aria-labelledby': `language-${l}` } }} />
              </Box>
            </Box>
          );
        })}
      </Lines>
      <Button size="small" endIcon={<ArrowForwardRounded />} onClick={() => setView({ tab: 'words' })} sx={{ mt: 1, ml: -0.5 }}>
        {t('Translate the words')}
      </Button>
    </>
  );
}
