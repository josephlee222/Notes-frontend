import { useState } from 'react';
import { Alert, Box, Card, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { Api, MODULES_STALE } from '../api';
import { useShell } from '../components/shell';
import { useOnline } from '../hooks';
import { useLoad } from '../useReset';
import { DUR, EASE, transition } from '../motion';
import { moduleIcon, nameOf } from './features';

const POLICIES = [
  { id: 'off', label: 'Off', help: 'Hidden for everyone. Nobody can turn it on.' },
  { id: 'available', label: 'Available', help: 'Off until each person turns it on in Settings › Features.' },
  { id: 'default_on', label: 'On', help: 'On for everyone. Each person can turn it off.' },
  { id: 'always_on', label: 'Always on', help: 'On for everyone. Nobody can turn it off.' },
];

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
  const list = rows || loaded.data;

  const change = async (m, policy) => {
    if (!policy || policy === m.policy) return;
    setSaving(m.id);
    const before = list;
    setRows(list.map((r) => (r.id === m.id ? { ...r, policy } : r)));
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
        Choose which features people can use. Within your choice, everyone can switch features in Settings › Features.
        Turning a feature off hides it in the app and from AI apps and keeps everyone&apos;s notes as they are.
      </Typography>
      {!online && <Alert severity="info">Connect to the internet to manage features.</Alert>}
      {online && loaded.error && <Alert severity="error">{loaded.error}</Alert>}
      <Stack spacing={1.5}>
        {online && !list && !loaded.error && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={132} sx={{ borderRadius: '16px' }} />)}
        {list?.map((m) => {
          const Icon = moduleIcon(m.id);
          const policy = POLICIES.find((p) => p.id === m.policy) || POLICIES[2];
          const share = m.users_total ? m.users_on / m.users_total : 0;
          return (
            <Card key={m.id} variant="outlined" sx={{ borderRadius: '16px', p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Icon sx={{ color: m.policy === 'off' ? 'text.disabled' : 'text.secondary', transition: transition('color', DUR.short4, EASE.standard) }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }} noWrap>
                    {m.name || nameOf(m.id)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {m.requires?.length ? `Needs ${m.requires.map(nameOf).join(', ')} · ` : ''}
                    {m.users_on} of {m.users_total} {m.users_total === 1 ? 'person has' : 'people have'} it on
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
              <ToggleButtonGroup
                exclusive
                size="small"
                fullWidth
                value={m.policy}
                disabled={!online || saving === m.id}
                onChange={(_, v) => change(m, v)}
                aria-label={`${m.name} for everyone`}
                sx={{
                  mt: 1.5,
                  // A Material 3 segmented button: one pill, the chosen segment filled.
                  borderRadius: '99px',
                  '& .MuiToggleButton-root': {
                    textTransform: 'none',
                    py: 0.625,
                    fontWeight: 500,
                    color: 'text.primary',
                    borderColor: 'divider',
                    transition: transition(['background-color', 'color'], DUR.short4, EASE.standard),
                  },
                  '& .MuiToggleButtonGroup-firstButton': { borderRadius: '99px 0 0 99px' },
                  '& .MuiToggleButtonGroup-lastButton': { borderRadius: '0 99px 99px 0' },
                  '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': {
                    bgcolor: 'primaryContainer.main',
                    color: 'primaryContainer.contrastText',
                  },
                }}
              >
                {POLICIES.map((p) => (
                  <ToggleButton key={p.id} value={p.id}>
                    {p.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }} aria-live="polite">
                {policy.help}
              </Typography>
            </Card>
          );
        })}
      </Stack>
    </Box>
  );
}
