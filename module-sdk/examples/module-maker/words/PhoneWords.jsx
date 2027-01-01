// The words on a phone: one language at a time, what is missing first.
import { useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import AutoFixHighOutlined from '@mui/icons-material/AutoFixHighOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import ContentPasteOutlined from '@mui/icons-material/ContentPasteOutlined';
import LanguageOutlined from '@mui/icons-material/LanguageOutlined';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import WidthFullOutlined from '@mui/icons-material/WidthFullOutlined';
import { num, openMenu, t, tn } from 'notes-kit/react';
import { ToggleChip, ToolButton } from '../ui/controls.jsx';
import { chooseLanguages, copyAsk, copyItems, pasteAnswer } from './askActions.js';
import { Cards } from './Cards.jsx';
import { SearchField } from './Filters.jsx';
import { languageName, written } from './languages.js';
import { Nothing } from './Nothing.jsx';
import { Progress } from './Progress.jsx';
import { useShown } from './useWords.js';

const TONAL = { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', '&:hover': { bgcolor: 'primaryContainer.main' } };

export function PhoneWords({ open, texts, progress, suggestions, filled, act, known, fillIn, tryLong }) {
  const { project } = open;
  const { languages } = project;
  const [chosen, setChosen] = useState(() => languages.find((l) => progress[l].missing.length)); // (the first one with something to do)
  const language = languages.includes(chosen) ? chosen : languages[0];
  const [only] = useState(() => new Map()); // (one array for each language, as the list goes by it)
  if (!only.has(language)) only.set(language, [language]);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState(null); // null: no search is open
  const { shown, look } = useShown({ project, texts, languages: only.get(language), filter, query: query ?? '', first: true });
  const scroller = useRef(null);
  const { done, total, missing, wrong } = progress[language];
  const common = known.filter((k) => k.language === language);
  const choose = (fields) => {
    if (fields.language) setChosen(fields.language);
    if (fields.filter) setFilter(fields.filter);
    look(project.words);
    scroller.current.scrollTop = 0;
  };
  const search = (next) => {
    setQuery(next);
    look(project.words);
  };
  const show = (value, label, count) => ({ label, hint: num(count), checked: filter === value, onPick: () => choose({ filter: value }) });
  const more = () => [
    show('all', t('All'), total),
    show('missing', t('Missing'), missing.length),
    (wrong.length > 0 || filter === 'check') && show('check', t('To check'), wrong.length),
    { divider: true },
    { label: t('Long words test'), icon: WidthFullOutlined, onPick: tryLong },
    { label: t('Copy for translation'), icon: ContentCopyOutlined, menu: copyItems(open, progress) },
    { label: t('Languages'), icon: LanguageOutlined, onPick: () => chooseLanguages(open) },
  ];
  return (
    <Box ref={scroller} data-scrolls tabIndex={-1} sx={{ outline: 'none', flex: 1, minWidth: 0, overflowY: 'auto', overscrollBehavior: 'contain', px: 2, pb: 4 }}>
      <Box sx={{ position: 'sticky', top: 0, zIndex: 6, mx: -2, px: 2, py: 1, display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'background.default' }}>
        {query == null ? (
          <>
            <Box role="radiogroup" aria-label={t('Language')} sx={{ flex: 1, minWidth: 0, display: 'flex', gap: 1, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
              {languages.map((l) => (
                <ToggleChip key={l} role="radio" aria-pressed={undefined} aria-checked={l === language} lang={l} on={l === language} onClick={() => choose({ language: l })} sx={{ ...written(l), minHeight: 40, px: 1.5 }}>{languageName(l)}</ToggleChip>
              ))}
            </Box>
            <Box sx={{ display: 'flex', flex: 'none', mr: -1 }}>
              <ToolButton label={t('Search')} icon={SearchRounded} onClick={() => search('')} />
              <ToolButton label={t('More')} icon={MoreVertRounded} aria-haspopup="menu" onClick={(e) => openMenu(e, more(), { label: t('More') })} />
            </Box>
          </>
        ) : (
          <SearchField value={query} onChange={search} sx={{ flex: 1 }} />
        )}
      </Box>
      <Progress title={t('{done} of {total}', { done: num(done), total: num(total) })} done={done} total={total} sx={{ mt: 0.5, mb: 1.5 }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mb: 1.5 }}>
        <Button startIcon={<ContentCopyOutlined />} onClick={() => copyAsk(open, [language], !missing.length)} sx={{ ...TONAL, px: 1.5 }}>{missing.length ? t('Copy missing') : t('Copy all')}</Button>
        <Button variant="outlined" startIcon={<ContentPasteOutlined />} onClick={() => pasteAnswer(open)} sx={{ px: 1.5 }}>{t('Paste answer')}</Button>
        {common.length > 0 && <Button variant="outlined" startIcon={<AutoFixHighOutlined />} onClick={() => fillIn(common)} sx={{ gridColumn: '1 / -1' }}>{tn(common.length, 'Fill {n} common word', 'Fill {n} common words')}</Button>}
      </Box>
      {shown.length ? (
        <Cards key={language} {...{ project, language, suggestions, filled, act }} rows={shown} open={act.open} />
      ) : (
        <Nothing filter={filter} query={query ?? ''} onAll={() => (setQuery(null), choose({ filter: 'all' }))} />
      )}
    </Box>
  );
}
