// The guide: an index, a search and the entries. Over a project, beside the code, and as a page of its own (GuidePage.jsx). It fills what it is in, a column that is as
// high as there is room, and scrolls in itself.
import { use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { say, t } from 'notes-kit/react';
import { useWide } from '../ui/controls.jsx';
import { chapterOf, entryOf } from './data/index.js';
import { Entry } from './Entry.jsx';
import { isCode, nameOf } from './entry.js';
import { Index } from './Index.jsx';
import { COMES, MONO } from './look.js';
import { Chapter, Start } from './Overview.jsx';
import { Go } from './Rich.jsx';
import { Results, SearchField, useSearch } from './Search.jsx';
import { loadGuideWords, tg } from './words.js';

/** What a place in the guide is called, for the way back: { name, mono }. */
function placeName(at, searching) {
  const entry = entryOf(at);
  if (entry) return { name: isCode(entry) ? nameOf(entry) : tg(entry.title), mono: isCode(entry) };
  return { name: chapterOf(at) ? tg(chapterOf(at).title) : searching ? t('What was found') : t('All chapters') };
}

/** Nothing has the focus, or what had it is gone or lies under this. */
const isNowhere = () => document.activeElement.tabIndex < 0 || !!document.activeElement.closest('[inert]');

/**
 * at: what shows, '' for the first page or the id of an entry or a chapter; onGo(id): another one is wanted.
 * compact: one column, for a narrow place on a wide screen; on a phone it is so by itself.
 * before, onBack: where it was before, and how to get back there, for who keeps that itself (GuidePage.jsx). Else the guide does.
 */
export default function GuideBody({ at: wanted, onGo, compact, before: given, onBack }) {
  const loading = loadGuideWords();
  if (loading) use(loading);
  const wide = useWide() && !compact;
  const at = entryOf(wanted) || chapterOf(wanted) ? wanted : '';

  // Where one has been, for the way back. (What is changed from outside, as by "Open in the guide", counts as a way forward.)
  const [trail, setTrail] = useState([at]);
  if (trail.at(-1) !== at) setTrail(trail.at(-2) === at ? trail.slice(0, -1) : [...trail.slice(-50), at]);
  const last = onBack ? given : trail.at(-2);
  // (Opened right at an entry there is no way that one came, so it goes up.)
  const before = last ?? (entryOf(at)?.chapter || (at ? '' : null));
  const back = onBack && last != null ? onBack : () => onGo(before);

  const page = useRef(null);
  const title = useRef(null);
  const places = useRef(new Map()); // at -> how far it was scrolled
  const shown = useRef(at);
  const field = useRef(null);
  const go = (id) => id !== at && onGo(id);
  const search = useSearch(go, { clears: wide });
  useLayoutEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    // Back to where it was read; something new begins at its top.
    page.current.scrollTop = places.current.get(at) || 0;
    if (!wide || isNowhere()) title.current?.focus({ preventScroll: true });
    else say(placeName(at).name); // (the keyboard stays in the search or the index)
  }, [at, wide]);
  // (On a computer one can type at once what to look for.)
  useEffect(() => {
    if (!compact && isNowhere()) (wide && !at ? field : title).current?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const entry = entryOf(at);
  const chapter = chapterOf(at);
  // (It goes on from where it was only on the way back.)
  const leave = (fn) => (id) => {
    places.current.set(at, page.current.scrollTop);
    if (id !== undefined) places.current.delete(id);
    fn(id);
  };
  const forward = leave(go);

  // (Who keeps the way back has an arrow for it. Then this says which chapter it is in, and leads there.)
  const chapterAt = onBack && entryOf(at)?.chapter;
  const toward = chapterAt || (onBack && at ? '' : before);
  const way = placeName(toward, search.on);
  const up = (
    <Box sx={{ ml: -1.5, pt: wide ? 1.5 : 0.5, pb: wide ? 1 : 0.5, minHeight: wide ? 24 : 8 }}>
      {toward != null && (
        <Button size="small" color="inherit" startIcon={onBack ? null : <ArrowBackRounded />} onClick={() => (onBack ? forward(toward) : leave(back)())} sx={{ px: 1.5, minHeight: 40, maxWidth: '100%', color: 'text.secondary', justifyContent: 'flex-start', textAlign: 'start', lineHeight: 1.3 }}>
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...(way.mono && { ...MONO, fontSize: '0.8125rem' }) }}>{way.name}</Box>
        </Button>
      )}
    </Box>
  );
  const narrow = !wide;
  const inner = entry ? <Entry entry={entry} title={title} up={up} compact={compact} /> : chapter ? <Chapter chapter={chapter} onGo={forward} title={title} up={up} compact={narrow} /> : <Start onGo={forward} title={title} compact={narrow} />;
  const isFound = narrow && !at && search.on;
  return (
    <Go value={forward}>
      <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, width: '100%', display: 'flex', ...(wide && { borderTop: 1, borderColor: 'divider' }) }}>
        {wide && (
          <Box sx={{ width: 288, flex: 'none', display: 'flex', flexDirection: 'column', minHeight: 0, borderRight: 1, borderColor: 'divider' }}>
            <Box sx={{ p: 1.5, pb: 1.25, flex: 'none' }}><SearchField ref={field} search={search} small /></Box>
            {search.on ? <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 1.5, pb: 3, scrollbarWidth: 'thin' }}><Results search={search} small /></Box> : <Index at={at} onGo={forward} />}
          </Box>
        )}
        <Box ref={page} component="main" sx={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', containerType: 'inline-size', containerName: 'guide', display: 'flex', flexDirection: 'column' }}>
          {narrow && !at && (
            <Box sx={{ position: 'sticky', top: 0, zIndex: 2, px: 2, pt: 1, pb: 1.25, bgcolor: 'background.default', flex: 'none' }}><SearchField search={search} /></Box>
          )}
          {isFound ? (
            <Box sx={{ px: 2, pt: 1, pb: 5 }}><Results search={search} /></Box>
          ) : (
            <Box key={at} sx={{ flex: '1 0 auto', minWidth: 0, ...COMES }}>{inner}</Box>
          )}
        </Box>
      </Box>
    </Go>
  );
}
