// The guide as a page of its own, from the first page of the maker. What it has to say is fetched when it is opened, and isn't a part of what the maker starts with.
import { lazy, Suspense, useState } from 'react';
import { Box } from '@mui/material';
import { goBack, Load, t, TopBar } from 'notes-kit/react';

const GuideBody = lazy(() => import('./GuideBody.jsx'));

/** at: an entry to begin with. The arrow back goes through what was read before it leaves. */
export function GuidePage({ at = '' }) {
  const [trail, setTrail] = useState([at]);
  const back = () => setTrail((all) => all.slice(0, -1));
  const more = trail.length > 1;
  return (
    <>
      <TopBar title={t('Guide')} depth={trail.length} back={more ? back : goBack} />
      <Box sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
        <Suspense fallback={<Load from={{ loading: true }} />}>
          <GuideBody at={trail.at(-1)} before={trail.at(-2)} onGo={(id) => setTrail((all) => [...all, id])} onBack={back} />
        </Suspense>
      </Box>
    </>
  );
}
