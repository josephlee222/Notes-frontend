import { useEffect, useLayoutEffect, useRef } from 'react';
import { Alert, Button, CircularProgress, Stack } from '@mui/material';
import { t } from '../i18n';
import { useLatest } from '../useLatest';
import { useScroller } from './pane';

// Ask for the next page when the end of the list is this far below the screen.
const AHEAD = 600;

/**
 * The end of a list that comes page by page (pagedList.js): asks for the next page as it comes into view. The button is
 * for the keyboard, and for when that failed; whoever is on it goes on with the first of the new items.
 *   pages, list   from usePagedList()
 *   box           a ref to the element the items are in
 */
export default function LoadMore({ pages, list, box }) {
  const { items, more, busy, error } = pages;
  const button = useRef(null);
  const next = useRef(null); // where the new items start, for someone who is on the button
  const scroller = useScroller();
  const load = useLatest(() => {
    next.current = document.activeElement === button.current ? box.current.children.length : null;
    list.next();
  });
  const wanted = more && !busy && !error;
  useEffect(() => {
    if (!wanted) return undefined;
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && load.current(), { root: scroller === window ? null : scroller, rootMargin: `${AHEAD}px 0px` });
    seen.observe(button.current);
    return () => seen.disconnect();
  }, [wanted, scroller, load]);
  const count = items?.length;
  useLayoutEffect(() => {
    if (next.current != null) box.current?.children[next.current]?.querySelector('button, a')?.focus();
    next.current = null;
  }, [count, box]);

  if (!more) return null;
  return (
    <Stack spacing={1.5} sx={{ alignItems: 'center', py: 3 }}>
      {error && (
        <Alert severity="warning" sx={{ borderRadius: '12px' }}>
          {error.message}
        </Alert>
      )}
      <Button ref={button} color="inherit" aria-busy={busy === 'more'} onClick={() => load.current()} startIcon={busy === 'more' && <CircularProgress size={16} color="inherit" />} sx={{ borderRadius: 99, px: 3, minHeight: 40 }}>
        {t('Load more')}
      </Button>
    </Stack>
  );
}
