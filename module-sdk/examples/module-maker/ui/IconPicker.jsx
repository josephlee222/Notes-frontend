// The dialog behind pickIcon(): a field to search in, and the icons by group. It closes with { icon }: { name, d }, or null for none; with nothing when it was dismissed.
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, IconButton, InputAdornment, Typography } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import { Empty, isEnter, language, reduced, t, tn } from 'notes-kit/react';
import { lookUp } from '../words/dictionary.js';
import { Sheet, TextInput, useWide } from './controls.jsx';
import { findIcons, makeIcons, step } from './icons/find.js';
import { GROUPS } from './icons/icons.js';

let made = { icons: [] };
/** (The common words of an app are known in every language, so that the icons can be found by them.) */
function allIcons() {
  const id = language();
  if (made.id !== id) made = { id, icons: makeIcons(id === 'en' ? undefined : (word) => lookUp(word, id)) };
  return made.icons;
}

const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

export function IconPicker({ open, close, value, needed }) {
  const wide = useWide();
  const [query, setQuery] = useState('');
  const wanted = useDeferredValue(query).trim();
  const grid = useRef(null);
  const groups = useMemo(() => {
    const found = findIcons(allIcons(), wanted);
    return wanted ? [{ id: 'found', icons: found }] : GROUPS.map((g) => ({ ...g, icons: found.filter((i) => i.group === g.id) }));
  }, [wanted]);
  const count = groups.reduce((n, g) => n + g.icons.length, 0);
  const pick = useCallback((icon) => close({ icon: { name: icon.name, d: icon.d } }), [close]);

  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Choose an icon')}
      width={600}
      flush
      head={value && !needed && <Button color="inherit" onClick={() => close({ icon: null })}>{t('No icon')}</Button>}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: wide ? 'min(620px, calc(100vh - 140px))' : 'calc(88dvh - 92px)' }}>
        <Box sx={{ px: 3, pb: 1, flex: 'none' }}>
          <TextInput
            autoFocus={wide}
            placeholder={t('Search icons')}
            value={query}
            onChange={setQuery}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && count) grid.current?.querySelector('[tabindex="0"]')?.focus();
              else if (isEnter(e) && query.trim()) {
                const first = findIcons(allIcons(), query)[0];
                if (first) pick(first);
              } else return;
              e.preventDefault();
            }}
            startAdornment={<InputAdornment position="start"><SearchRounded /></InputAdornment>}
            endAdornment={
              query && (
                <InputAdornment position="end">
                  <IconButton size="small" edge="end" aria-label={t('Clear')} onClick={() => setQuery('')}><CloseRounded fontSize="small" /></IconButton>
                </InputAdornment>
              )
            }
            inputProps={{ type: 'search', enterKeyHint: 'search' }}
          />
        </Box>
        {!wanted && <Jumps groups={groups} grid={grid} />}
        <Box ref={grid} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', px: 2.5, pb: 2, position: 'relative' }}>
          {count ? <Grid key={wanted} groups={groups} value={value?.name} onPick={pick} /> : <Empty icon={SearchOffOutlined} title={t('No icon for “{words}”', { words: wanted })}>{t('Try another word, such as water, home or clock.')}</Empty>}
        </Box>
        <Box role="status" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>{wanted ? tn(count, '{n} icon', '{n} icons') : ''}</Box>
      </Box>
    </Sheet>
  );
}

/** The names of the groups in a line: a press goes there. */
function Jumps({ groups, grid }) {
  const go = (id) => {
    const at = grid.current.querySelector(`[data-group="${id}"]`);
    grid.current.scrollTo({ top: at.offsetTop, behavior: reduced() ? 'instant' : 'smooth' });
  };
  return (
    <Box
      role="group"
      aria-label={t('Groups of icons')}
      sx={{
        flex: 'none', display: 'flex', gap: 0.75, px: 3, pb: 1, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, maskImage: 'linear-gradient(90deg, transparent, #000 24px calc(100% - 40px), transparent)',
        '& button': { flex: 'none', minHeight: { xs: 40, sm: 32 }, px: 1.5, border: 0, borderRadius: '10px', bgcolor: 'action.hover', color: 'text.secondary', font: 'inherit', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer', '&:hover': { color: 'text.primary', bgcolor: 'action.selected' } },
      }}
    >
      {groups.map((g) => (
        <button type="button" key={g.id} onClick={() => go(g.id)}>{t(g.name)}</button>
      ))}
    </Box>
  );
}

// (Plain buttons: a component of MUI for each of hundreds would take longer than all the rest.)
const look = {
  '& .icons': { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))' },
  '& button': { display: 'grid', placeItems: 'center', height: 48, p: 0, border: 0, borderRadius: '12px', bgcolor: 'transparent', color: 'text.primary', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' },
  '& button:hover': { bgcolor: 'action.hover' },
  '& button:active': { bgcolor: 'action.selected' },
  '& button[aria-selected=true]': { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' },
  '& button:focus-visible': { outlineOffset: '-3px' },
  '& svg': { width: 24, height: 24, fill: 'currentColor', pointerEvents: 'none' },
};

const Grid = memo(function Grid({ groups, value, onPick }) {
  const node = useRef(null);
  const all = groups.flatMap((g) => g.icons);
  const [at, setAt] = useState(() => Math.max(0, all.findIndex((i) => i.name === value))); // the one that Tab goes to
  const buttons = () => node.current.querySelectorAll('[role=option]');
  // The one it has now is in sight at once.
  useEffect(() => {
    const now = node.current.querySelector('[aria-selected=true]');
    const scroller = node.current.parentElement;
    if (now) scroller.scrollTop = now.offsetTop - scroller.clientHeight / 2 + 24;
  }, []);
  const onKeyDown = (e) => {
    if (!KEYS.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const columns = getComputedStyle(node.current.querySelector('.icons')).gridTemplateColumns.split(' ').length;
    const next = step(groups.map((g) => g.icons.length), columns, at, e.key);
    setAt(next);
    buttons()[next].focus();
  };
  const firsts = groups.map((_, i) => groups.slice(0, i).reduce((n, g) => n + g.icons.length, 0));
  return (
    <Box ref={node} role="listbox" aria-label={t('Icons')} onKeyDown={onKeyDown} sx={look}>
      {groups.map((g, nth) => (
        <div key={g.id} role="group" data-group={g.id} aria-label={g.name ? t(g.name) : t('Found')}>
          {g.name && <Typography aria-hidden variant="caption" color="textSecondary" component="div" sx={{ fontWeight: 600, fontSize: '0.8125rem', px: 0.5, pt: 1.5, pb: 0.5 }}>{t(g.name)}</Typography>}
          <div className="icons">
            {g.icons.map((icon, i) => {
              const mine = firsts[nth] + i;
              return (
                <button type="button" key={icon.name} role="option" aria-selected={icon.name === value} aria-label={icon.label} title={icon.label} tabIndex={mine === at ? 0 : -1} onFocus={() => setAt(mine)} onClick={() => onPick(icon)}>
                  <svg viewBox="0 0 24 24" aria-hidden><path d={icon.d} /></svg>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </Box>
  );
});
