// The words where there is room: the table of all languages.
import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import ContentPasteOutlined from '@mui/icons-material/ContentPasteOutlined';
import LanguageOutlined from '@mui/icons-material/LanguageOutlined';
import { t } from 'notes-kit/react';
import { Tools, ToolButton } from '../ui/controls.jsx';
import { chooseLanguages, openCopyMenu, pasteAnswer } from './askActions.js';
import { Filters } from './Filters.jsx';
import { languageName } from './languages.js';
import { Nothing } from './Nothing.jsx';
import { Progress } from './Progress.jsx';
import { Table } from './Table.jsx';
import { useShown } from './useWords.js';

export function WideWords({ open, texts, progress, suggestions, filled, act, known, fillIn, long, tryLong }) {
  const { project } = open;
  const { languages } = project;
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const { shown, look } = useShown({ project, texts, languages, filter, query });
  const sum = (what) => languages.reduce((n, l) => n + progress[l][what].length, 0);
  const choose = (next) => {
    setFilter(next);
    look(project.words);
  };
  const search = (next) => {
    setQuery(next);
    look(project.words);
  };
  return (
    <>
      <Tools>
        <ToolButton label={t('Languages')} icon={LanguageOutlined} onClick={() => chooseLanguages(open)} />
        <Button startIcon={<ContentCopyOutlined />} aria-haspopup="menu" onClick={(e) => openCopyMenu(e, open, progress)} sx={{ px: 2, minWidth: 0, whiteSpace: 'nowrap' }}>{t('Copy for translation')}</Button>
        <Button variant="outlined" startIcon={<ContentPasteOutlined />} onClick={() => pasteAnswer(open)} sx={{ minWidth: 0, whiteSpace: 'nowrap' }}>{t('Paste answer')}</Button>
      </Tools>
      <Box data-scrolls tabIndex={-1} sx={{ outline: 'none', flex: 1, minWidth: 0, overflowY: 'auto', px: 2.5, pb: 10, position: 'relative' }}>
        {/* (No room at the top of what scrolls: the heads of the columns would stay below it.) */}
        <Box sx={{ display: 'flex', gap: 3, pt: 2.5, mb: 2 }}>
          {languages.map((l) => <Progress key={l} language={l} title={languageName(l)} done={progress[l].done} total={progress[l].total} sx={{ flex: '1 1 0', maxWidth: 420 }} />)}
        </Box>
        <Box sx={{ mb: 2 }}>
          <Filters {...{ filter, query, long }} known={known.length} onFilter={choose} onQuery={search} all={texts.length} missing={sum('missing')} wrong={sum('wrong')} onLong={tryLong} onFill={() => fillIn(known)} />
        </Box>
        {shown.length ? <Table key={languages.join()} {...{ project, suggestions, filled, act }} rows={shown} open={act.open} /> : <Nothing filter={filter} query={query} onAll={() => (setQuery(''), choose('all'))} />}
        {shown.length > 0 && <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 1.5, mx: 1 }}>{t('Enter goes to the next row, Tab to the next field, Alt+Enter makes a new line.')}</Typography>}
      </Box>
    </>
  );
}
