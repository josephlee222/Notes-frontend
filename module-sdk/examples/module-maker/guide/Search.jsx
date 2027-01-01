// The search of the guide: the field, and what it finds.
import { useDeferredValue, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, InputBase, Typography } from '@mui/material';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { isEnter, isEscape, isTyping, language, t } from 'notes-kit/react';
import { CHAPTERS, chapterOf, ENTRIES } from './data/index.js';
import { briefOf, isCode, nameOf, unlinked } from './entry.js';
import { byChapter, makeIndex, marks } from './find.js';
import { MONO } from './look.js';
import { readable, spokenWords, tg } from './words.js';
import { Tag } from '../ui/controls.jsx';

let made = null; // { language, index }: made once for each language, when something is looked for
const indexNow = () => {
  if (made?.language !== language()) made = { language: language(), index: makeIndex(ENTRIES, { chapters: CHAPTERS, words: readable, translate: tg, spoken: spokenWords() }) };
  return made.index;
};

/** What a query finds: in groups by chapter, and all in that order; terms: what to mark; meant: what was taken for what is nowhere. */
function look(query) {
  const { found, terms } = query.trim() ? indexNow().find(query) : { found: [], terms: [] };
  const groups = byChapter(found);
  return { groups, flat: groups.flatMap(({ entries }) => entries), terms, meant: found.length && !terms.every((term) => query.toLowerCase().normalize('NFKC').includes(term)) ? terms.join(' ') : '' };
}

/** What is typed, what it finds, and which one is chosen with the arrows: for <SearchField> and <Results>. clears: what is typed goes once something was picked. */
export function useSearch(onPick, { clears }) {
  const [query, setQuery] = useState('');
  const late = useDeferredValue(query);
  const [chosen, setChosen] = useState(0);
  const { groups, flat, terms, meant } = useMemo(() => look(late), [late]);
  const id = useId();
  return {
    ...{ id, query, groups, flat, terms, meant, chosen: Math.min(chosen, flat.length - 1), on: !!query.trim(), ready: late === query },
    set: (text) => (setQuery(text), setChosen(0)),
    move: (way) => flat.length && setChosen((now) => (Math.min(now, flat.length - 1) + way + flat.length) % flat.length),
    pick(entry) {
      // (Who types fast presses Enter before what is found is on the page.)
      const all = late === query ? flat : look(query).flat;
      entry ??= all[Math.min(chosen, all.length - 1)];
      if (!entry) return;
      if (clears) setQuery('');
      onPick(entry.id);
    },
  };
}

/** small: for the column at the left. ref: to put the cursor there. */
export function SearchField({ search, small, ref, sx }) {
  const input = useRef(null);
  useImperativeHandle(ref, () => input.current);
  // "/" from anywhere on the page.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || isTyping(e) || !input.current?.offsetParent) return;
      e.preventDefault();
      input.current.focus();
      input.current.select();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') search.move(e.key === 'ArrowDown' ? 1 : -1);
    else if (isEnter(e)) search.pick();
    else if (isEscape(e) && search.query) search.set('');
    else return;
    e.preventDefault();
  };
  const words = t('Search methods or words');
  return (
    <InputBase
      inputRef={input}
      value={search.query}
      onChange={(e) => search.set(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={words}
      startAdornment={<SearchRounded sx={{ fontSize: 20, mr: 1.25, color: 'text.secondary' }} />}
      endAdornment={
        search.query && (
          <IconButton size="small" aria-label={t('Clear search')} onClick={() => (search.set(''), input.current.focus())} sx={{ mr: -1 }}>
            <CloseRounded fontSize="small" />
          </IconButton>
        )
      }
      slotProps={{ input: { type: 'text', enterKeyHint: 'search', autoCapitalize: 'none', spellCheck: false, autoComplete: 'off', role: 'combobox', 'aria-label': words, 'aria-expanded': search.on, 'aria-controls': search.id, 'aria-autocomplete': 'list', 'aria-activedescendant': search.on && search.groups.length ? `${search.id}-${search.chosen}` : undefined } }}
      sx={[{ width: '100%', height: small ? 42 : 48, px: 2, borderRadius: '24px', bgcolor: 'action.hover', fontSize: small ? '0.875rem' : '1rem', transition: 'box-shadow 150ms', '&.Mui-focused': { boxShadow: (theme) => `inset 0 0 0 2px ${theme.palette.primary.main}` }, '& input': { p: 0, textOverflow: 'ellipsis' } }, sx].flat()}
    />
  );
}

/** A text with what was looked for in it marked. */
function Marked({ text, terms }) {
  const found = marks(text, terms);
  if (!found.length) return text;
  const pieces = [];
  let at = 0;
  for (const [from, to] of found) {
    pieces.push(text.slice(at, from), <Box component="mark" key={from} sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', borderRadius: '4px', px: '1px', mx: '-1px' }}>{text.slice(from, to)}</Box>);
    at = to;
  }
  return [...pieces, text.slice(at)];
}

/** What was found, in cards by chapter. small: for the column at the left. */
export function Results({ search, small }) {
  const { groups, flat, terms, meant, chosen, id } = search;
  const list = useRef(null);
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [chosen, groups]);
  return (
    <Box ref={list} sx={{ opacity: search.ready ? 1 : 0.6, transition: 'opacity 150ms' }}>
      <Typography role="status" variant="body2" color="textSecondary" sx={{ px: small ? 1.75 : 0.5, '&:not(:empty)': { pb: 1 } }}>
        {!groups.length && search.ready ? t('Nothing for “{words}”. Try another word, such as save, picture or timer.', { words: search.query.trim() }) : meant ? t('This is for “{words}”.', { words: meant }) : ''}
      </Typography>
      <Box id={id} role="listbox" aria-label={t('Found')} sx={{ display: 'grid', gap: small ? 1 : 2.5 }}>
        {groups.map(({ chapter, entries }) => (
          <Box key={chapter} role="group" aria-label={tg(chapterOf(chapter).title)}>
            <Typography aria-hidden variant="caption" color="textSecondary" sx={{ display: 'block', fontWeight: 600, fontSize: '0.8125rem', px: small ? 1.75 : 0.5, pb: small ? 0.5 : 1, pt: small ? 0.5 : 0 }}>{tg(chapterOf(chapter).title)}</Typography>
            <Box sx={small ? {} : { bgcolor: 'background.paper', borderRadius: '16px', overflow: 'hidden', border: 1, borderColor: 'divider' }}>
              {entries.map((entry, i) => {
                const at = flat.indexOf(entry);
                const on = at === chosen;
                return (
                  <ButtonBase
                    key={entry.id}
                    id={`${id}-${at}`}
                    role="option"
                    aria-selected={on}
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => search.pick(entry)}
                    sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'start', gap: 1.5, px: small ? 1.75 : 2, py: small ? 0.75 : 1.25, minHeight: small ? 44 : 60, ...(small ? { borderRadius: '12px' } : i && { borderTop: 1, borderColor: 'divider' }), bgcolor: on && small ? 'action.selected' : 'transparent', '&:hover': { bgcolor: 'action.hover' }, ...(on && !small && { '@media (hover: hover)': { bgcolor: 'action.selected' } }) }}
                  >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ overflowWrap: 'anywhere', lineHeight: 1.4, fontSize: small ? '0.875rem' : '0.9375rem', ...(isCode(entry) && { ...MONO, fontSize: small ? '0.8125rem' : '0.9375rem' }), ...(!isCode(entry) && { fontWeight: 500 }) }}>
                        <Marked text={isCode(entry) ? nameOf(entry) : tg(entry.title)} terms={terms} />
                      </Box>
                      <Typography variant="body2" color="textSecondary" sx={{ fontSize: small ? '0.75rem' : '0.8125rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        <Marked text={briefOf(unlinked(tg(entry.text))).replaceAll('`', '')} terms={terms} />
                      </Typography>
                    </Box>
                    {!small && entry.permission && <Tag mono sx={{ bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }}>{entry.permission}</Tag>}
                    {!small && <ChevronRightRounded sx={{ fontSize: 20, color: 'text.secondary' }} />}
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
