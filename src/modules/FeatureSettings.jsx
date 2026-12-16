import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Switch,
  Typography,
} from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { useShell } from '../components/shell';
import { DUR, EASE, transition } from '../motion';
import { dependents, missingDeps, moduleManifest, reasonText } from './state';
import { featureGroups, moduleIcon, nameOf, names } from './features';
import { useModuleSwitch } from './useModules';
import { CustomIcon, permissionShort } from './custom/info';

/**
 * Settings › Features: switch feature modules on or off for this account. Off hides the feature in
 * the app and from AI apps; the notes it works with stay, so turning it back on loses nothing.
 */
export default function FeatureSettings({ online }) {
  const { user, updateUser } = useAuth();
  const { toast } = useShell();
  const setModule = useModuleSwitch();
  // { id, deps, open }: waiting for "Turn off". Kept after closing so the dialog keeps its text while it fades.
  const [confirm, setConfirm] = useState(null);
  const closeConfirm = () => setConfirm((c) => c && { ...c, open: false });
  const all = user?.modules || [];
  // Built-in modules by category; custom ones (installed by an admin) under their own heading.
  const list = all.filter((m) => !m.custom);
  const custom = all.filter((m) => m.custom);
  const label = (id) => all.find((m) => m.id === id)?.custom?.name || nameOf(id);

  const apply = async (id, on) => {
    const bringing = on ? missingDeps(list, id) : [];
    try {
      await setModule(id, on);
    } catch (e) {
      toast(e.message || "Couldn't change that. Try again.");
      return;
    }
    const msg = on
      ? `${label(id)} turned on${bringing.length ? `, with ${names(bringing)}` : ''}`
      : `${label(id)} turned off`;
    // Undo puts back just this switch; modules it brought along or took with it follow the server's rules.
    toast(msg, { label: 'Undo', onClick: () => setModule(id, !on).catch((e) => toast(e.message)) });
  };

  const flip = (m) => {
    if (m.locked || !online) return;
    const on = !m.enabled;
    const deps = on ? [] : dependents(list, m.id);
    if (deps.length) setConfirm({ id: m.id, deps, open: true });
    else apply(m.id, on);
  };

  const takeBack = async (m) => {
    try {
      const next = await Api.moduleConsent(m.id, false);
      updateUser((u) => ({ ...u, modules: next }));
      toast(`Access taken back. ${m.custom.name} will ask again when you open it.`);
    } catch (e) {
      toast(e.message || "Couldn't change that. Try again.");
    }
  };

  if (!all.length) {
    return (
      <Typography color="text.secondary" sx={{ pt: 1 }}>
        {online ? 'This server has no features to switch.' : 'Connect to the internet to see your features.'}
      </Typography>
    );
  }
  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ pt: 1, pb: 1 }}>
        Turn off what you don&apos;t use. It disappears from the menu, the note menu and AI apps. Your notes stay as they
        are, so turning a feature back on brings everything back.
      </Typography>
      {!online && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600 }}>
          Connect to the internet to change these.
        </Typography>
      )}
      <List sx={{ mx: -3 }}>
        {featureGroups(list).flatMap((g) => [
          <ListSubheader key={`h-${g.id}`} disableSticky sx={{ px: 3, pt: 1, lineHeight: '40px', bgcolor: 'transparent', color: 'primary.main', fontWeight: 600 }}>
            {g.label}
          </ListSubheader>,
          ...g.rows.map((m) => {
            const Icon = moduleIcon(m.id);
            const why = reasonText(m);
            const man = moduleManifest(m.id);
            // While it is off, say what notes show instead (content modules).
            const summary = !m.enabled && man?.offText ? man.offText : man?.summary;
            return (
              <ListItemButton
                key={m.id}
                onClick={() => flip(m)}
                disabled={!online || m.locked}
                sx={{
                  minHeight: 64,
                  py: 1,
                  pl: 3 + m.depth * 4.5,
                  pr: 3,
                  alignItems: 'flex-start',
                  // Locked rows stay readable: only the switch looks disabled.
                  '&.Mui-disabled': { opacity: 1 },
                }}
              >
                <ListItemIcon
                  sx={{
                    mt: 1,
                    color: m.enabled ? 'text.primary' : 'text.disabled',
                    transition: transition('color', DUR.short4, EASE.standard),
                  }}
                >
                  <Icon />
                </ListItemIcon>
                <ListItemText
                  primary={nameOf(m.id)}
                  secondary={
                    <>
                      {summary}
                      {why && (
                        <Typography component="span" variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontWeight: 600, color: 'text.secondary' }}>
                          {m.locked && <LockOutlined sx={{ fontSize: 14 }} />}
                          {why}
                        </Typography>
                      )}
                    </>
                  }
                  slotProps={{ secondary: { component: 'span', sx: { display: 'block' } } }}
                />
                <Switch
                  edge="end"
                  checked={m.enabled}
                  disabled={!online || m.locked}
                  tabIndex={-1}
                  sx={{ mt: 0.5, flexShrink: 0 }}
                  slotProps={{ input: { 'aria-label': nameOf(m.id) } }}
                />
              </ListItemButton>
            );
          }),
        ])}
        {custom.length > 0 && (
          <ListSubheader disableSticky sx={{ px: 3, pt: 1, lineHeight: '40px', bgcolor: 'transparent', color: 'primary.main', fontWeight: 600 }}>
            Added by your admin
          </ListSubheader>
        )}
        {custom.map((m) => (
          <CustomRow key={m.id} m={m} online={online} onFlip={() => flip(m)} onTakeBack={() => takeBack(m)} />
        ))}
      </List>
      <Dialog open={!!confirm?.open} onClose={closeConfirm} maxWidth="xs">
        {confirm && (
          <>
            <DialogTitle>Turn off {nameOf(confirm.id)}?</DialogTitle>
            <DialogContent>
              <DialogContentText>
                {names(confirm.deps)} {confirm.deps.length > 1 ? 'need' : 'needs'} {nameOf(confirm.id)}, so{' '}
                {confirm.deps.length > 1 ? 'they turn' : 'it turns'} off too. Nothing is deleted.
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button color="inherit" onClick={closeConfirm}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  apply(confirm.id, false);
                  closeConfirm();
                }}
              >
                Turn off
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

/** A custom module: its switch, and what the person allowed it to do (with a way to take that back). */
function CustomRow({ m, online, onFlip, onTakeBack }) {
  const info = m.custom;
  const why = reasonText(m);
  const granted = info.granted || [];
  return (
    <ListItemButton
      onClick={onFlip}
      disabled={!online || m.locked}
      data-module={m.id}
      sx={{ minHeight: 64, py: 1, px: 3, alignItems: 'flex-start', '&.Mui-disabled': { opacity: 1 } }}
    >
      <ListItemIcon sx={{ mt: 1, color: m.enabled ? 'text.primary' : 'text.disabled', transition: transition('color', DUR.short4, EASE.standard) }}>
        <CustomIcon info={info} fallback={ExtensionOutlined} />
      </ListItemIcon>
      <ListItemText
        primary={info.name}
        secondary={
          <>
            {info.summary}
            {granted.length > 0 && (
              <Typography component="span" variant="caption" sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1, mt: 0.5, color: 'text.secondary' }}>
                Allowed: {granted.map(permissionShort).join(', ')}
                <Button
                  component="span"
                  size="small"
                  disabled={!online}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTakeBack();
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  sx={{ minWidth: 0, px: 1, py: 0, ml: -1, fontSize: 12, borderRadius: 99 }}
                >
                  Take back
                </Button>
              </Typography>
            )}
            {why && (
              <Typography component="span" variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontWeight: 600, color: 'text.secondary' }}>
                {m.locked && <LockOutlined sx={{ fontSize: 14 }} />}
                {why}
              </Typography>
            )}
          </>
        }
        slotProps={{ secondary: { component: 'span', sx: { display: 'block' } } }}
      />
      <Switch edge="end" checked={m.enabled} disabled={!online || m.locked} tabIndex={-1} sx={{ mt: 0.5, flexShrink: 0 }} slotProps={{ input: { 'aria-label': info.name } }} />
    </ListItemButton>
  );
}
