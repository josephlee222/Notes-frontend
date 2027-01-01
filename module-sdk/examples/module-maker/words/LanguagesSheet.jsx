// Which language a module is written in, and into which ones it is translated.
import { Box, Button, Typography } from '@mui/material';
import { t } from 'notes-kit/react';
import { LANGUAGES, setFields } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { GroupName, PickInput, Sheet, SwitchRow } from '../ui/controls.jsx';
import { languageName } from './languages.js';
import { useProgress, useTexts } from './useWords.js';

/** The language it is written in becomes another: what it was translated into that one before is no translation any more, but it was in one that may be wanted now. */
function writtenIn(project, language) {
  const wanted = new Set([...project.languages, project.language]);
  wanted.delete(language);
  return setFields(project, { language, languages: LANGUAGES.filter((l) => wanted.has(l)) });
}
const into = (project, language, on) => setFields(project, { languages: LANGUAGES.filter((l) => (l === language ? on : project.languages.includes(l))) });

export function LanguagesSheet({ open, close }) {
  const { project, change } = useProject();
  const texts = useTexts(project);
  const progress = useProgress(project, texts);
  const note = (language) => {
    const own = progress[language];
    if (own) return own.missing.length ? t('{done} of {total} texts', own) : t('All texts are translated');
    return Object.keys(project.words[language] || {}).length ? t('What was translated before is still there') : undefined;
  };
  return (
    <Sheet open={open} onClose={() => close()} title={t('Languages')} width={440} actions={<Button variant="contained" onClick={() => close()}>{t('Done')}</Button>}>
      <PickInput
        label={t('Written in')}
        help={t('The language of the texts in your layout, blocks and code. This only says which one it is, it changes no text.')}
        value={project.language}
        onChange={(language) => change((p) => writtenIn(p, language))}
        options={LANGUAGES.map((l) => ({ value: l, label: languageName(l) }))}
      />
      <GroupName sx={{ mt: 3, mb: 0.5 }}>{t('Translated into')}</GroupName>
      <Box>
        {LANGUAGES.filter((l) => l !== project.language).map((l) => (
          <SwitchRow key={l} label={<span lang={l}>{languageName(l)}</span>} note={note(l)} checked={project.languages.includes(l)} onChange={(on) => change((p) => into(p, l, on))} sx={{ minHeight: 56 }} />
        ))}
      </Box>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>
        {t('People see the module in the language of their app. Where a translation is missing they see {language}.', { language: languageName(project.language) })}
      </Typography>
    </Sheet>
  );
}
