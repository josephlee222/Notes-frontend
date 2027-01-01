import { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import NotFound from '../../pages/NotFound';
import { useAuth } from '../../AuthContext';
import { lazyDialog } from '../../lazyDialog';
import { lazyPage } from '../../lazyPage';
import { customEntry, pageSlot } from './info';
import ModuleBar from './ModuleBar';
import { ModuleView } from './ModuleView';

const ModuleOffPage = lazyPage(() => import('../ModuleOff'));
const PackageOffer = lazyDialog(() => import('../PackageOffer'));

/** A page for a custom module (its "page" slot), at /m/<id>. */
export default function CustomModulePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const entry = customEntry(user, id);
  const slot = pageSlot(entry?.custom);
  if (!entry || !slot) return <NotFound />;
  if (!entry.enabled) return <ModuleOffPage id={id} />;
  return <Page key={id} id={id} info={entry.custom} slot={slot} />;
}

function Page({ id, info, slot }) {
  const nav = useNavigate();
  const module = useMemo(() => ({ id, info, slot }), [id, info, slot]);
  const [bar, setBar] = useState(null); // what the module has in the app bar
  const [offer, setOffer] = useState(null); // the package it offered last: { n, open, file, name, done, answer }
  const ui = {
    bar: setBar,
    offer: (file, name) => new Promise((done) => setOffer((last) => ({ n: (last?.n || 0) + 1, open: true, file, name, done }))),
  };
  // The module hears of it once the window has let go of the focus, which goes back to the module (see useModuleFrame).
  useEffect(() => {
    if (offer && !offer.open) offer.done(offer.answer);
  }, [offer]);
  return (
    // (An iPhone's keyboard lies over the page. The module ends above it, since it can't know of it: see keyboardInset.js.)
    <Box sx={{ height: 'calc(var(--app-h) - var(--kb-inset, 0px))', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <ModuleBar name={slot.title || info.name} bar={bar} onLeave={() => nav('/')} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', mb: 'max(0px, env(safe-area-inset-bottom, 0px) - var(--kb-inset, 0px))', mr: 'var(--edge-r)' }}>
        <ModuleView module={module} ui={ui} onCancel={() => nav('/')} />
      </Box>
      {offer && <PackageOffer key={offer.n} open={offer.open} from={id} file={offer.file} name={offer.name} onClose={(answer) => setOffer({ ...offer, open: false, answer })} />}
    </Box>
  );
}
