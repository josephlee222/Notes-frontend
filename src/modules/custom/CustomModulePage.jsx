import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import NotFound from '../../pages/NotFound';
import { useAuth } from '../../AuthContext';
import { lazyPage } from '../../lazyPage';
import { customEntry, pageSlot } from './info';
import ModuleBar from './ModuleBar';
import { ModuleView } from './ModuleView';

const ModuleOffPage = lazyPage(() => import('../ModuleOff'));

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
  return (
    <Box sx={{ height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <ModuleBar name={slot.title || info.name} bar={bar} onLeave={() => nav('/')} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', mb: 'env(safe-area-inset-bottom)', mr: 'var(--edge-r)' }}>
        <ModuleView module={module} ui={{ bar: setBar }} onCancel={() => nav('/')} />
      </Box>
    </Box>
  );
}
