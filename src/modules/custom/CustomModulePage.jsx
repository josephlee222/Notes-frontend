import { useMemo } from 'react';
import { Box } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import TopBar from '../../components/TopBar';
import NotFound from '../../pages/NotFound';
import { useAuth } from '../../AuthContext';
import { lazyPage } from '../../lazyPage';
import { customEntry, pageSlot } from './info';
import { ModuleView } from './ModuleView';

const ModuleOffPage = lazyPage(() => import('../ModuleOff'));

/** A page for a custom module (its "page" slot), at /m/<id>. */
export default function CustomModulePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const entry = customEntry(user, id);
  const info = entry?.custom;
  const slot = pageSlot(info);
  const module = useMemo(() => ({ id, info, slot }), [id, info, slot]);
  if (!entry || !slot) return <NotFound />;
  if (!entry.enabled) return <ModuleOffPage id={id} />;
  return (
    <Box sx={{ height: 'var(--app-h)', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <TopBar title={slot.title || info.name} />
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative', mb: 'env(safe-area-inset-bottom)', mr: 'var(--edge-r)' }}>
        <ModuleView key={id} module={module} onCancel={() => nav('/')} />
      </Box>
    </Box>
  );
}
