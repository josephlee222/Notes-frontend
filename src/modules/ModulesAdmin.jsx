import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Box, Card, Skeleton, Stack, Typography } from '@mui/material';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { useOnline } from '../hooks';
import { commas, num, sentences, t, tn } from '../i18n';
import { useLatest } from '../useLatest';
import { useLoad } from '../useReset';
import { DUR, EASE, transition } from '../motion';
import { moduleIcon, nameOf } from './features';
import { changeQueue } from './changeQueue';
import { translated } from './custom/info';
import AskedFor from './AskedFor';
import CustomModulesAdmin from './CustomModulesAdmin';
import PolicyPicker from './PolicyPicker';
import { moduleManifest } from './state';

// Outside the page: what is still on its way when the admin leaves the tab counts when they come back.
const send = changeQueue({
  apply: (rows, { id, policy }) => rows.map((r) => (r.id === id ? { ...r, policy } : r)),
  reload: () => Api.adminModules(),
});

// (The server's name is English.)
const nameIn = (m) => (moduleManifest(m.id) ? nameOf(m.id) : m.name);

/**
 * Admin › Features: the policy for each feature module, and how many people have it on. People choose
 * for themselves within the policy (Settings › Features); turning a module off never deletes data.
 */
export default function ModulesAdmin() {
  const { toast } = useShell();
  const online = useOnline();
  const { refreshUser } = useAuth();
  const [all, setAll] = useState();
  const latest = useLatest(all);
  const view = useMemo(() => ({ get: () => latest.current, show: setAll }), [latest]);
  const change = useCallback((what, request) => send(view, what, request), [view]);
  const loaded = useLoad(online, () => change(null, () => Api.adminModules()), []);
  const list = all?.filter((m) => !m.custom);
  const custom = all?.filter((m) => m.custom).map(translated);

  const left = useRef(0);
  const setPolicy = async (m, policy) => {
    if (!policy || policy === m.policy) return;
    left.current++;
    try {
      await change({ id: m.id, policy }, () => Api.setModulePolicy(m.id, policy));
    } catch (e) {
      toast(sentences(t("The setting for {name} didn't change.", { name: nameIn(m) }), e.message));
    }
    // The admin's own switches may have changed too.
    if (!--left.current) refreshUser().catch(() => {});
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <AskedFor modules={all} online={online} change={change} />
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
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
          const name = nameIn(m);
          const share = m.users_total ? m.users_on / m.users_total : 0;
          return (
            <Card key={m.id} variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Icon sx={{ color: m.policy === 'off' ? 'text.disabled' : 'text.secondary', transition: transition('color', DUR.short4, EASE.standard) }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }} noWrap>
                    {name}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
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
              <PolicyPicker policy={m.policy} name={name} disabled={!online} onChange={(v) => setPolicy(m, v)} />
            </Card>
          );
        })}
      </Stack>
      {online && all && <CustomModulesAdmin list={custom} change={change} setPolicy={setPolicy} toast={toast} />}
    </Box>
  );
}
