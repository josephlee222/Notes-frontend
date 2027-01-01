// The index at the left: the chapters, which open, and what is in them.
import { useLayoutEffect, useRef, useState } from 'react';
import { Box, ButtonBase, Collapse } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { Icon, t } from 'notes-kit/react';
import { CHAPTERS, chapterOf, ENTRIES, entryOf } from './data/index.js';
import { isCode, nameOf } from './entry.js';
import { ICONS, MONO } from './look.js';
import { tg } from './words.js';

const IN = new Map(CHAPTERS.map(({ id }) => [id, ENTRIES.filter(({ chapter }) => chapter === id)]));
/** The entries of a chapter in groups, [{ group, entries }]. */
export const groupsOf = (chapter) => {
  const groups = [];
  for (const entry of IN.get(chapter)) {
    if (!groups.length || groups.at(-1).group !== entry.group) groups.push({ group: entry.group, entries: [] });
    groups.at(-1).entries.push(entry);
  }
  return groups;
};

const ROW = { justifyContent: 'flex-start', textAlign: 'start', width: '100%', borderRadius: '12px', px: 1.75, '&.Mui-focusVisible': { bgcolor: 'action.focus' } };
const On = { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', fontWeight: 600, '&:hover': { bgcolor: 'primaryContainer.main' } };

/** at: the entry or the chapter that shows. */
export function Index({ at, onGo }) {
  const here = entryOf(at)?.chapter || chapterOf(at)?.id || CHAPTERS[0].id;
  const [open, setOpen] = useState(() => new Set([here]));
  // (The chapter of what shows opens, however one got there.)
  const [was, setWas] = useState(here);
  if (was !== here) {
    setWas(here);
    if (!open.has(here)) setOpen(new Set([...open, here]));
  }
  const nav = useRef(null);
  // All of it is one stop for Tab, or what stands beside it would be far away: the arrow keys go through it.
  const [last, setLast] = useState({ at, id: null }); // the row that had the focus while this was shown
  const isThere = (id) => !!id && (!entryOf(id) || open.has(entryOf(id).chapter));
  const stop = [last.at === at && last.id, at].find(isThere) || CHAPTERS[0].id;
  useLayoutEffect(() => {
    const row = nav.current.querySelector('[aria-current]');
    const list = nav.current;
    if (!row) return;
    const gone = () => {
      const [a, b] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
      if (a.top < b.top + 24 || a.bottom > b.bottom - 24) list.scrollTop += a.top - b.top - list.clientHeight / 3;
    };
    gone();
    const again = setTimeout(gone, 260); // (once its chapter has opened)
    return () => clearTimeout(again);
  }, [at]);

  const toggle = (id) => {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpen(next);
    if (next.has(id)) onGo(id);
  };
  const onKeyDown = (e) => {
    const rows = [...nav.current.querySelectorAll('button')];
    const i = rows.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (i < 0 || to == null || !rows[to]) return;
    e.preventDefault();
    rows[to].focus();
  };
  const row = (id) => ({ tabIndex: id === stop ? 0 : -1, onFocus: () => setLast({ at, id }) });
  return (
    <Box ref={nav} component="nav" aria-label={t('What is in the guide')} onKeyDown={onKeyDown} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', px: 1.5, pb: 3, scrollbarWidth: 'thin' }}>
      {CHAPTERS.map((chapter) => {
        const isOpen = open.has(chapter.id);
        const on = at === chapter.id;
        return (
          <Box key={chapter.id}>
            <ButtonBase {...row(chapter.id)} aria-expanded={isOpen} aria-current={on ? 'page' : undefined} onClick={() => toggle(chapter.id)} sx={[ROW, { minHeight: 40, py: 0.75, lineHeight: 1.3, gap: 1.25, fontSize: '0.875rem', fontWeight: 600, '&:hover': { bgcolor: 'action.hover' } }, on && On]}>
              <Icon of={ICONS[chapter.icon]} sx={{ fontSize: 20, color: on ? 'inherit' : 'text.secondary' }} />
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{tg(chapter.title)}</Box>
              <ExpandMoreRounded sx={{ fontSize: 18, color: on ? 'inherit' : 'text.secondary', transition: 'transform var(--notes-short, 150ms)', transform: isOpen ? 'none' : 'rotate(-90deg)' }} />
            </ButtonBase>
            <Collapse in={isOpen} timeout={200} unmountOnExit>
              <Box sx={{ pt: 0.25, pb: 1.25 }}>
                {groupsOf(chapter.id).map(({ group, entries }, i) => (
                  <Box key={group || i}>
                    {group && <Box sx={{ pl: '47px', pr: 1, pt: i ? 1.25 : 0.5, pb: 0.5, fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary' }}>{entries[0].auto ? t(group) : tg(group)}</Box>}
                    {entries.map((entry) => {
                      const now = entry.id === at;
                      return (
                        <ButtonBase key={entry.id} {...row(entry.id)} aria-current={now ? 'page' : undefined} onClick={() => onGo(entry.id)} sx={[ROW, { display: 'block', pl: '47px', pr: 1, py: '6px', minHeight: 32, fontSize: '0.875rem', lineHeight: 1.4, overflowWrap: 'anywhere', '&:hover': { bgcolor: 'action.hover' } }, isCode(entry) && { ...MONO, fontSize: '0.8125rem' }, now && On]}>
                          {isCode(entry) ? nameOf(entry) : tg(entry.title)}
                        </ButtonBase>
                      );
                    })}
                  </Box>
                ))}
              </Box>
            </Collapse>
          </Box>
        );
      })}
    </Box>
  );
}
