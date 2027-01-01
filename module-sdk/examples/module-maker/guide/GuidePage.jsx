// The guide as a page of its own, from the first page of the maker, and over a module that is being made. What it has to say is fetched when it is opened, and isn't a part
// of what the maker starts with.
import { lazy, Suspense, useState } from 'react';
import { Box } from '@mui/material';
import { goBack, Load, t, TopBar } from 'notes-kit/react';

const GuideBody = lazy(() => import('./GuideBody.jsx'));

/** at: an entry to begin with; leave: what the arrow back does once it has gone through all that was read; under: how many pages are below this one. */
export function GuidePage({ at = '', leave = goBack, under = 1 }) {
  const [trail, setTrail] = useState([at]);
  const back = () => setTrail((all) => all.slice(0, -1));
  const more = trail.length > 1;
  return (
    <>
      <TopBar title={t('Guide')} depth={under + trail.length - 1} back={more ? back : leave} />
      <Box sx={{ position: 'fixed', inset: 0, zIndex: 'appBar', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
        <Suspense fallback={<Load from={{ loading: true }} />}>
          <GuideBody at={trail.at(-1)} before={trail.at(-2)} onGo={(id) => setTrail((all) => [...all, id])} onBack={back} />
        </Suspense>
      </Box>
    </>
  );
}
