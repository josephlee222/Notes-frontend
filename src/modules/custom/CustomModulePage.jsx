import { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import NotFound from '../../pages/NotFound';
import { useAuth } from '../../AuthContext';
import { t } from '../../i18n';
import { lazyDialog } from '../../lazyDialog';
import { lazyPage } from '../../lazyPage';
import { Gallery } from '../gallery';
import { pageContext } from './gallery';
import { customEntry, pageSlot } from './info';
import ModuleBar from './ModuleBar';
import { ModuleView } from './ModuleView';

const ModuleOffPage = lazyPage(() => import('../ModuleOff'));
const PackageOffer = lazyDialog(() => import('../PackageOffer'));
const GalleryShare = lazyDialog(() => import('../GalleryShare'));
const ReportTemplate = lazyDialog(() => import('../../components/ReportTemplate'));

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
  const { search } = useLocation();
  const context = useMemo(() => pageContext(search), [search]);
  const module = useMemo(() => ({ id, info, slot }), [id, info, slot]);
  const [bar, setBar] = useState(null); // what the module has in the app bar
  const [asked, setAsked] = useState(null); // the window of the app's that it opened last: { n, kind, what, open, done, answer }
  const ask = (kind, what) => new Promise((done) => setAsked((last) => ({ n: (last?.n || 0) + 1, kind, what, open: true, done })));
  const ui = {
    bar: setBar,
    offer: (file, name) => ask('offer', { file, name }),
    share: (item) => ask('share', { item }),
    report: (item) => ask('report', item),
  };
  // The module hears of it once the window has let go of the focus, which goes back to the module (see useModuleFrame).
  useEffect(() => {
    if (asked && !asked.open) asked.done(asked.answer);
  }, [asked]);
  const its = asked && { open: asked.open, onClose: (answer) => setAsked({ ...asked, open: false, answer }) };
  return (
    // (An iPhone's keyboard lies over the page. The module ends above it, since it can't know of it: see keyboardInset.js.)
    <Box sx={{ height: 'calc(var(--app-h) - var(--kb-inset, 0px))', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <ModuleBar name={slot.title || info.name} bar={bar} onLeave={() => nav('/')} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', mb: 'max(0px, env(safe-area-inset-bottom, 0px) - var(--kb-inset, 0px))', mr: 'var(--edge-r)' }}>
        <ModuleView module={module} context={context} ui={ui} onCancel={() => nav('/')} />
      </Box>
      {asked?.kind === 'offer' && <PackageOffer {...its} key={asked.n} from={id} {...asked.what} />}
      {asked?.kind === 'share' && <GalleryShare {...its} key={asked.n} from={id} module={info.name} {...asked.what} />}
      {asked?.kind === 'report' && <ReportTemplate {...its} key={asked.n} title={asked.what.title ? t('What is wrong with “{title}”?', { title: asked.what.title }) : t('What is wrong with this?')} send={(reason) => Gallery.report(id, asked.what.id, reason)} />}
    </Box>
  );
}
