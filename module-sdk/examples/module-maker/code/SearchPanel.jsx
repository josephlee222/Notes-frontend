// Find and replace, over the code: as the rest of the app looks, tied to CodeMirror's search.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, InputBase, Tooltip, useMediaQuery } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';
import FindReplaceOutlined from '@mui/icons-material/FindReplaceOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import TuneRounded from '@mui/icons-material/TuneRounded';
import { closeSearchPanel, findNext, findPrevious, getSearchQuery, replaceAll, replaceNext, SearchQuery, setSearchQuery } from '@codemirror/search';
import { isEnter, isEscape, t } from 'notes-kit/react';

const MOST = 1000; // (counted; more than that is "1000+")
/** How many there are, and which one is chosen. */
function countOf(view, query) {
  if (!query.search || !query.valid) return null;
  const { from, to } = view.state.selection.main;
  let [total, at] = [0, 0];
  const cursor = query.getCursor(view.state);
  for (let next = cursor.next(); !next.done && total <= MOST; next = cursor.next()) {
    total++;
    if (next.value.from === from && next.value.to === to) at = total;
  }
  return { total, at };
}

const field = { flex: 1, minWidth: 0, minHeight: 40, px: 1.5, borderRadius: '12px', bgcolor: 'action.hover', fontSize: '0.9375rem', '@media (pointer: coarse)': { fontSize: '1rem' }, '& input': { p: 0, fontFamily: 'var(--mono)', '&::placeholder': { fontFamily: 'body2.fontFamily' } } };

/** status: the store of useEditor(), which says when the cursor has moved. */
export function SearchPanel({ view, readOnly, status }) {
  const [query, setQuery] = useState(() => getSearchQuery(view.state));
  const [more, setMore] = useState(false); // (what it is replaced with; on a phone also how to look)
  const narrow = useMediaQuery('(max-width: 600px)');
  const [count, setCount] = useState(() => countOf(view, query));
  const input = useRef(null);
  const wrong = query.regexp && !!query.search && !query.valid;

  const change = (fields) => {
    const next = new SearchQuery({ search: query.search, replace: query.replace, caseSensitive: query.caseSensitive, wholeWord: query.wholeWord, regexp: query.regexp, literal: !query.regexp, ...fields });
    setQuery(next);
    view.dispatch({ effects: setSearchQuery.of(next) });
    // (Goes to the first one from here on, without leaving the field.)
    if ('search' in fields && next.valid) {
      const from = view.state.selection.main.from;
      const found = next.getCursor(view.state, from).next();
      const first = found.done ? next.getCursor(view.state).next() : found;
      if (!first.done) view.dispatch({ selection: { anchor: first.value.from, head: first.value.to }, scrollIntoView: true });
    }
    setCount(countOf(view, next));
  };
  const recount = useEffectEvent(() => setCount(countOf(view, query)));
  useEffect(() => {
    let timer = 0;
    const stop = status.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(recount, 80);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [status]);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const close = () => {
    closeSearchPanel(view);
    view.focus();
  };
  const onKeyDown = (run) => (e) => {
    if (isEscape(e)) close();
    else if (isEnter(e)) (e.shiftKey ? findPrevious : run)(view);
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f') input.current?.select();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const said = wrong ? t('Not finished') : !count ? '' : count.total ? (count.at ? t('{n} of {all}', { n: count.at, all: count.total > MOST ? `${MOST}+` : count.total }) : count.total > MOST ? `${MOST}+` : String(count.total)) : t('Not found');
  const option = (key, sign, name) => (
    <Tooltip title={name}>
      <ButtonBase aria-pressed={query[key]} aria-label={name} onClick={() => change({ [key]: !query[key], ...(key === 'regexp' && { literal: query.regexp }) })} sx={{ width: narrow ? 44 : 32, height: narrow ? 40 : 32, flex: 'none', borderRadius: '9px', fontFamily: 'var(--mono)', fontSize: '0.8125rem', fontWeight: 600, color: 'text.secondary', ...(query[key] && { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}>
        {sign}
      </ButtonBase>
    </Tooltip>
  );
  const options = (
    <>
      {option('caseSensitive', 'Aa', t('Capitals count'))}
      {option('wholeWord', 'ab|', t('Whole words'))}
      {option('regexp', '.*', t('Pattern'))}
    </>
  );
  const button = (name, IconOf, run, { on, ...more } = {}) => (
    <Tooltip title={name} placement="top">
      <span>
        <IconButton aria-label={name} onClick={() => run(view)} {...more} sx={{ p: 0, width: 40, height: 40, minWidth: 40, minHeight: 40, ...(on && { '&, &:hover': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' } }) }}>
          <IconOf sx={{ fontSize: 22 }} />
        </IconButton>
      </span>
    </Tooltip>
  );
  const replace = (
    <>
      <Words disabled={!count?.total} onClick={() => replaceNext(view)}>{t('Replace')}</Words>
      <Words disabled={!count?.total} onClick={() => replaceAll(view)}>{t('All')}</Words>
    </>
  );
  return (
    <Box role="search" sx={{ display: 'grid', gap: 1, px: 1.5, py: 1, bgcolor: 'background.default' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <InputBase
          inputRef={input}
          value={query.search}
          placeholder={t('Find')}
          error={wrong}
          onChange={(e) => change({ search: e.target.value })}
          onKeyDown={onKeyDown(findNext)}
          inputProps={{ 'aria-label': t('Find'), autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false, enterKeyHint: 'search' }}
          startAdornment={!narrow && <SearchRounded sx={{ fontSize: 20, mr: 1, color: 'text.secondary' }} />}
          endAdornment={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '2px', mr: -1 }}>
              <Box component="span" aria-live="polite" sx={{ fontSize: '0.8125rem', color: wrong ? 'error.main' : 'text.secondary', whiteSpace: 'nowrap', pl: 1, pr: 0.5 }}>{said}</Box>
              {!narrow && options}
            </Box>
          }
          sx={field}
        />
        {button(t('The one before'), KeyboardArrowUpRounded, findPrevious, { disabled: !count?.total })}
        {button(t('The next one'), KeyboardArrowDownRounded, findNext, { disabled: !count?.total })}
        {(narrow || !readOnly) && button(narrow ? t('Replace and more') : t('Replace'), narrow ? TuneRounded : FindReplaceOutlined, () => setMore(!more), { 'aria-expanded': more, on: more })}
        {button(t('Close'), CloseRounded, close)}
      </Box>
      {more && !readOnly && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <InputBase value={query.replace} placeholder={t('Replace with')} onChange={(e) => change({ replace: e.target.value })} onKeyDown={onKeyDown(replaceNext)} inputProps={{ 'aria-label': t('Replace with'), autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false }} sx={field} />
          {!narrow && replace}
        </Box>
      )}
      {more && narrow && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {options}
          <Box sx={{ flex: 1 }} />
          {!readOnly && replace}
        </Box>
      )}
    </Box>
  );
}
const Words = (props) => <ButtonBase {...props} sx={{ minHeight: 40, px: 1.5, borderRadius: '12px', fontSize: '0.875rem', fontWeight: 600, color: 'primary.main', '&:hover': { bgcolor: 'action.hover' }, '&.Mui-disabled': { color: 'action.disabled' } }} />;
