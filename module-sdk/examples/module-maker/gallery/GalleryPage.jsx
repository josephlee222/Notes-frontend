// What people on this server share: modules and parts to start from. One of them opens in LookPage.jsx.
import { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, InputBase } from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import SearchRounded from '@mui/icons-material/SearchRounded';
import VolunteerActivismOutlined from '@mui/icons-material/VolunteerActivismOutlined';
import { Empty, goBack, isEscape, Load, Page, say, t, tn, TopBar } from 'notes-kit/react';
import { BusyButton } from '../ui/BusyButton.jsx';
import { Segments, ToggleChip } from '../ui/controls.jsx';
import { Note } from '../ui/Note.jsx';
import { GalleryCard, GRID, PaleCard } from './GalleryCard.jsx';
import { useMissing } from './here.js';
import { useGallery } from './useGallery.js';

const WAIT = 250; // ms after the last letter

/** kind: what shows first, 'module' or 'part'. */
export default function GalleryPage({ kind: first = 'module' }) {
  const [kind, setKind] = useState(first);
  const [sort, setSort] = useState('popular');
  const [mine, setMine] = useState(false);
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed.trim()), WAIT);
    return () => clearTimeout(timer);
  }, [typed]);
  const from = useGallery({ kind, query, sort, mine });
  const { items, total, about, isLate, error } = from;
  const isMissing = useMissing(error);
  const list = useRef(null);

  // (Who can't see the list hears what came of the search.)
  const isFound = !!query && about?.query === query;
  useEffect(() => void (isFound && say(tn(total, 'One found', '{n} found'))), [isFound, total]);

  // (Who stopped sharing something and comes back is where that was, and doesn't begin at the top.)
  const results = useRef(null);
  const last = useRef(null); // what had the focus in there
  const buttons = () => [...results.current.querySelectorAll('button')];
  useEffect(() => {
    if (!results.current || !last.current || last.current.button.isConnected || document.activeElement !== document.body) return;
    const left = buttons();
    (left[last.current.at] || left.at(-1))?.focus({ preventScroll: true });
  }, [items]);

  const all = () => {
    setTyped('');
    setQuery('');
    setMine(false);
  };
  const more = async () => {
    const before = items.length;
    await from.more();
    setTimeout(() => list.current?.children[before]?.querySelector('button')?.focus());
  };
  const isOther = isLate && (about.kind !== kind || about.mine !== mine); // (what shows is nothing like what comes)
  return (
    <Page width={1168} sx={{ pt: { xs: 1, sm: 1.5 } }}>
      <TopBar title={t('From others here')} />
      {isMissing ? (
        <NoGallery />
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, rowGap: 1, mb: 2 }}>
            <Search value={typed} onChange={setTyped} />
            <Segments label={t('What')} value={kind} onChange={setKind} options={[{ value: 'module', label: t('Modules') }, { value: 'part', label: t('Parts') }]} />
            <Segments label={t('Order')} value={sort} onChange={setSort} options={[{ value: 'popular', label: t('Popular') }, { value: 'new', label: t('New') }]} />
            <ToggleChip on={mine} onClick={() => setMine(!mine)} sx={{ minHeight: 40 }}>{t('Shared by you')}</ToggleChip>
          </Box>
          <Box ref={results} onFocus={(e) => (last.current = { button: e.target, at: buttons().indexOf(e.target) })}>
            {(from.loading && !error) || isOther ? (
              <Box component="ul" aria-label={t('Loading')} sx={{ ...GRID, '@keyframes late': { from: { opacity: 0 } }, animation: 'late 200ms linear 200ms backwards' }}>
                {Array.from({ length: 6 }, (_, i) => <PaleCard key={i} />)}
              </Box>
            ) : (
              <Load from={from}>
                {items.length ? (
                  <>
                    <Box ref={list} component="ul" aria-busy={isLate} sx={{ ...GRID, opacity: isLate ? 0.5 : 1, transition: `opacity 200ms ${isLate ? '200ms' : '0ms'}` }}>
                      {items.map((item) => <GalleryCard key={item.id} item={item} />)}
                    </Box>
                    {from.isMore ? (
                      <Box sx={{ display: 'grid', placeItems: 'center', mt: 2.5 }}>
                        <BusyButton variant="outlined" busy={from.isComing} onClick={more}>{t('Show more')}</BusyButton>
                      </Box>
                    ) : (
                      <ShareYours />
                    )}
                  </>
                ) : (
                  <Nothing {...{ query, mine, all }} />
                )}
              </Load>
            )}
          </Box>
        </>
      )}
    </Page>
  );
}

function Search({ value, onChange }) {
  const field = useRef(null);
  const words = t('Search what others shared');
  return (
    <InputBase
      inputRef={field}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (!isEscape(e) || !value) return;
        e.preventDefault();
        onChange('');
      }}
      placeholder={words}
      startAdornment={<SearchRounded sx={{ fontSize: 22, mr: 1.5, color: 'text.secondary' }} />}
      endAdornment={
        value && (
          <IconButton size="small" aria-label={t('Clear')} onClick={() => (onChange(''), field.current.focus())} sx={{ mr: -1 }}>
            <CloseRounded sx={{ fontSize: 20 }} />
          </IconButton>
        )
      }
      slotProps={{ input: { 'aria-label': words, type: 'text', enterKeyHint: 'search', autoComplete: 'off', maxLength: 100 } }}
      sx={{ flex: '1 1 280px', height: 48, px: 2, borderRadius: '24px', bgcolor: 'action.hover', fontSize: 'max(16px, 1rem)', outline: '2px solid transparent', outlineOffset: -2, '&.Mui-focused': { outlineColor: 'primary.main' } }}
    />
  );
}

const HOW = () => t('To share one of yours, open its menu.');
const ShareYours = () => <Note icon={VolunteerActivismOutlined} sx={{ mt: 2, px: 2, borderRadius: '16px' }}>{HOW()}</Note>;

function Nothing({ query, mine, all }) {
  if (query) return <Empty icon={SearchOffOutlined} title={t('Nothing for “{words}”', { words: query })} action={<Button onClick={all}>{t('Show all')}</Button>} />;
  return (
    <Empty icon={GroupsOutlined} title={mine ? t("You haven't shared anything yet") : t('Nothing shared yet')} action={mine && <Button onClick={all}>{t('Show all')}</Button>}>
      {HOW()}
    </Empty>
  );
}

/** An app that is older than the maker. */
export const NoGallery = () => (
  <Empty icon={GroupsOutlined} title={t("Sharing isn't available here")} action={<Button variant="contained" onClick={goBack}>{t('Back')}</Button>}>
    {t('This needs a newer version of the app. Reload it first.')}
  </Empty>
);
