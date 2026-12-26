import { useState } from 'react';
import { Alert, Box, Card, Skeleton, Stack, Typography } from '@mui/material';
import { Api, MODULES_STALE } from '../api';
import { useShell } from '../components/shell';
import { useOnline } from '../hooks';
import { commas, num, sentences, t, tn } from '../i18n';
import { useLoad } from '../useReset';
import { DUR, EASE, transition } from '../motion';
import { moduleIcon, nameOf } from './features';
import CustomModulesAdmin from './CustomModulesAdmin';
import PolicyPicker from './PolicyPicker';
import { moduleManifest } from './state';


/**
 * Admin › Features: the policy for each feature module, and how many people have it on. People choose
 * for themselves within the policy (Settings › Features); turning a module off never deletes data.
 */
export default function ModulesAdmin() {
  const { toast } = useShell();
  const online = useOnline();
  const loaded = useLoad(online, () => Api.adminModules(), []);
  const [rows, setRows] = useState(null);
  const [saving, setSaving] = useState(null);
  const all = rows || loaded.data;
  const list = all?.filter((m) => !m.custom);
  const custom = all?.filter((m) => m.custom);

  const change = async (m, policy) => {
    if (!policy || policy === m.policy) return;
    setSaving(m.id);
    const before = all;
    setRows(all.map((r) => (r.id === m.id ? { ...r, policy } : r)));
    try {
      setRows(await Api.setModulePolicy(m.id, policy));
      // The admin's own switches may have changed too.
      window.dispatchEvent(new Event(MODULES_STALE));
    } catch (e) {
      setRows(before);
      toast(e.message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {sentences(
          t('Choose which features people can use. Within your choice, everyone can switch features in Settings › Features.'),
          t("Turning a feature off hides it in the app and from AI apps and keeps everyone's notes as they are."),
        )}
      </Typography>
      {!online && <Alert severity="info">{t('Connect to the internet to manage features.')}</Alert>}
      {online && loaded.error && <Alert severity="error">{loaded.error}</Alert>}
      <Stack spacing={1.5}>
        {online && !list && !loaded.error && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={132} sx={{ borderRadius: '16px' }} />)}
        {list?.map((m) => {
          const Icon = moduleIcon(m.id);
          const name = moduleManifest(m.id) ? nameOf(m.id) : m.name; // the server's name is English
          const share = m.users_total ? m.users_on / m.users_total : 0;
          return (
            <Card key={m.id} variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Icon sx={{ color: m.policy === 'off' ? 'text.disabled' : 'text.secondary', transition: transition('color', DUR.short4, EASE.standard) }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }} noWrap>
                    {name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {m.requires?.length ? `${t('Needs {names}', { names: commas(m.requires.map(nameOf)) })} · ` : ''}
                    {tn(m.users_total, '{on} of {n} person has it on', '{on} of {n} people have it on', { on: num(m.users_on) })}
                  </Typography>
                </Box>
              </Box>
              {/* How many have it on, as a thin bar that slides when the policy changes. */}
              <Box sx={{ mt: 1.25, height: 4, borderRadius: 2, bgcolor: 'action.hover', overflow: 'hidden' }} aria-hidden>
                <Box
                  sx={{
                    height: '100%',
                    width: '100%',
                    bgcolor: 'primary.main',
                    transformOrigin: 'left',
                    transform: `scaleX(${share})`,
                    transition: transition('transform', DUR.medium2, EASE.emphasized),
                  }}
                />
              </Box>
              <PolicyPicker policy={m.policy} name={name} disabled={!online || saving === m.id} onChange={(v) => change(m, v)} />
            </Card>
          );
        })}
      </Stack>
      {online && all && <CustomModulesAdmin list={custom} setRows={setRows} change={change} saving={saving} toast={toast} />}
    </Box>
  );
}
