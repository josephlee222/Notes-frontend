import { Suspense, useId, useRef, useState } from 'react';
import {
  Box,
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
import { DialogBoundary } from '../components/ErrorBoundary';
import { useShell } from '../components/shell';
import { SwitchRow } from '../components/SwitchRow';
import { formatBytes } from '../format';
import { commas, sentences, t, tn } from '../i18n';
import { lazyPart } from '../lazyPart';
import { DUR, EASE, transition } from '../motion';
import { dependents, missingDeps, moduleManifest, reasonText } from './state';
import { featureGroups, moduleIcon, nameOf, names } from './features';
import { useModuleChange, useModuleSwitch } from './useModuleSwitch';
import { CustomIcon, missingConsent, translated } from './custom/info';
import { permissionLong, permissionShort } from './custom/words';

const YouAskedFor = lazyPart(() => import('./YouAskedFor')); // (most people never ask for anything)

/**
 * Settings › Features: switch feature modules on or off for this account. Off hides the feature in
 * the app and from AI apps; the notes it works with stay, so turning it back on loses nothing.
 */
export default function FeatureSettings({ online }) {
  const { user } = useAuth();
  const { toast } = useShell();
  const setModule = useModuleSwitch();
  const change = useModuleChange();
  // { id, deps, open }: waiting for "Turn off". Kept after closing so the dialog keeps its text while it fades.
  const [confirm, setConfirm] = useState(null);
  const closeConfirm = () => setConfirm((c) => c && { ...c, open: false });
  // { m, open }: waiting for "Delete" of what a custom module saved.
  const [clearing, setClearing] = useState(null);
  const closeClearing = () => setClearing((c) => c && { ...c, open: false });
  const all = (user?.modules || []).map(translated);
  // Built-in modules by category; custom ones (installed by an admin) under their own heading.
  const list = all.filter((m) => !m.custom);
  const custom = all.filter((m) => m.custom);
  const asked = user?.asked?.length || 0; // (an admin, see YouAskedFor.jsx)
  const label = (id) => all.find((m) => m.id === id)?.custom?.name || nameOf(id);

  // Several in a row: what is said about the ones that worked mustn't take the place of what is said about one that didn't.
  const run = useRef({ left: 0, failed: false });
  const apply = async (id, on) => {
    const bringing = on ? missingDeps(list, id) : [];
    const name = label(id);
    const { current: row } = run;
    row.left++;
    const error = await setModule(id, on).then(() => null, (e) => e);
    row.left--;
    row.failed ||= !!error;
    if (error) toast(sentences(on ? t('{name} is still off.', { name }) : t('{name} is still on.', { name }), error.message));
    else if (!row.failed) {
      const done = !on
        ? t('{name} turned off', { name })
        : bringing.length
          ? t('{name} turned on, with {others}', { name, others: names(bringing) })
          : t('{name} turned on', { name });
      // Undo puts back just this switch; modules it brought along or took with it follow the server's rules.
      toast(done, { label: t('Undo'), onClick: () => setModule(id, !on).catch((e) => toast(e.message)) });
    }
    if (!row.left) row.failed = false;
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
      await change(null, () => Api.moduleConsent(m.id, false));
      toast(t('Access taken back. {name} will ask again when you open it.', { name: m.custom.name }));
    } catch (e) {
      toast(e.message || t("Couldn't change that. Try again."));
    }
  };

  // What a custom module can do without, one permission at a time. (The module hears of it at once, also while it is open.)
  const letIt = async (m, permission, on) => {
    const granted = (m.custom.granted || []).filter((p) => p !== permission);
    try {
      await change({ id: m.id, granted: on ? [...granted, permission] : granted }, () => Api.moduleConsent(m.id, on, { optional: [permission] }));
    } catch (e) {
      toast(e.code === 'consent_changed' ? t('{name} has been updated', { name: m.custom.name }) : e.message || t("Couldn't change that. Try again."));
    }
  };

  const clearData = async (m) => {
    closeClearing();
    try {
      await change(null, () => Api.deleteModuleData(m.id));
      toast(t('Deleted what {name} saved', { name: m.custom.name }));
    } catch (e) {
      toast(e.message || t("Couldn't delete that. Try again."));
    }
  };

  if (!all.length) {
    return (
      <Typography color="textSecondary" sx={{ pt: 1 }}>
        {online ? t('This server has no features to switch.') : t('Connect to the internet to see your features.')}
      </Typography>
    );
  }
  return (
    <>
      <Typography variant="body2" color="textSecondary" sx={{ pt: 1, pb: 1 }}>
        {t(
          "Turn off what you don't use. It disappears from the menu, the note menu and AI apps. Your notes stay as they are, so turning a feature back on brings everything back.",
        )}
      </Typography>
      {!online && (
        <Typography variant="caption" color="textSecondary" sx={{ display: 'block', fontWeight: 600 }}>
          {t('Connect to the internet to change these.')}
        </Typography>
      )}
      {online && asked > 0 && (
        <DialogBoundary inline>
          <Suspense fallback={<Box sx={{ height: 48 + 60 * asked }} />}>
            <YouAskedFor modules={all} onTurnOn={flip} />
          </Suspense>
        </DialogBoundary>
      )}
      <List component="div" sx={{ mx: -3 }}>
        {featureGroups(list).flatMap((g) => [
          <ListSubheader key={`h-${g.id}`} component="h3" disableSticky sx={{ m: 0, px: 3, pt: 1, lineHeight: '40px', bgcolor: 'transparent', color: 'primary.main', fontWeight: 600 }}>
            {g.label}
          </ListSubheader>,
          ...g.rows.map((m) => {
            const Icon = moduleIcon(m.id);
            const why = reasonText(m);
            const man = moduleManifest(m.id);
            // While it is off, say what notes show instead (content modules).
            const summary = !m.enabled && man?.offText ? man.offText : man?.summary;
            return (
              <SwitchRow
                key={m.id}
                icon={<Icon />}
                iconSx={{
                  mt: 1,
                  color: m.enabled ? 'text.primary' : 'text.disabled',
                  transition: transition('color', DUR.short4, EASE.standard),
                }}
                title={nameOf(m.id)}
                hint={
                  (summary || why) && (
                    <>
                      {summary && t(summary)}
                      {why && (
                        <Typography component="span" variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontWeight: 600, color: 'text.secondary' }}>
                          {m.locked && <LockOutlined sx={{ fontSize: 14 }} />}
                          {why}
                        </Typography>
                      )}
                    </>
                  )
                }
                checked={m.enabled}
                onChange={() => flip(m)}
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
              />
            );
          }),
        ])}
        {custom.length > 0 && (
          <ListSubheader component="h3" disableSticky sx={{ m: 0, px: 3, pt: 1, lineHeight: '40px', bgcolor: 'transparent', color: 'primary.main', fontWeight: 600 }}>
            {t('Added by your admin')}
          </ListSubheader>
        )}
        {custom.map((m) => (
          <CustomRow key={m.id} m={m} online={online} onFlip={() => flip(m)} onTakeBack={() => takeBack(m)} onLet={(permission, on) => letIt(m, permission, on)} onClear={() => setClearing({ m, open: true })} />
        ))}
      </List>
      <Dialog open={!!confirm?.open} onClose={closeConfirm} maxWidth="xs">
        {confirm && (
          <>
            <DialogTitle>{t('Turn off {name}?', { name: nameOf(confirm.id) })}</DialogTitle>
            <DialogContent>
              <DialogContentText>
                {tn(
                  confirm.deps.length,
                  '{others} needs {name}, so it turns off too. Nothing is deleted.',
                  '{others} need {name}, so they turn off too. Nothing is deleted.',
                  { others: names(confirm.deps), name: nameOf(confirm.id) },
                )}
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button color="inherit" onClick={closeConfirm}>
                {t('Cancel')}
              </Button>
              <Button
                onClick={() => {
                  apply(confirm.id, false);
                  closeConfirm();
                }}
              >
                {t('Turn off')}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      <Dialog open={!!clearing?.open} onClose={closeClearing} maxWidth="xs">
        {clearing && (
          <>
            <DialogTitle>{t('Delete what {name} saved?', { name: clearing.m.custom.name })}</DialogTitle>
            <DialogContent>
              <DialogContentText>
                {t('Its settings and data for you ({size}) are deleted for good, and it starts fresh the next time you open it. Your notes stay as they are.', {
                  size: formatBytes(clearing.m.custom.saved),
                })}
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button color="inherit" onClick={closeClearing}>
                {t('Cancel')}
              </Button>
              <Button color="error" onClick={() => clearData(clearing.m)}>
                {t('Delete')}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

/** A small action inside a row where a tap elsewhere switches. */
function RowAction({ onClick, disabled, children }) {
  return (
    <Button
      size="small"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onMouseDown={(e) => e.stopPropagation()}
      sx={{ minWidth: 0, minHeight: 28, px: 1, py: 0, ml: -1, fontSize: 12, borderRadius: 99 }}
    >
      {children}
    </Button>
  );
}

const LINE = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1, mt: 0.5, color: 'text.secondary' };

/** A custom module: its switch, what the person allowed it to do (with a way to take that back), and what it
 *  keeps for them (with a way to delete it). It holds buttons, so here the switch itself is the control: a tap
 *  elsewhere on the row works too, but the keyboard and screen readers only meet the switch.
 *  Under it a switch for each thing that it can do without, once it was allowed the rest. */
function CustomRow({ m, online, onFlip, onTakeBack, onLet, onClear }) {
  const id = useId();
  const info = m.custom;
  const why = reasonText(m);
  const optional = (m.enabled && !missingConsent(info).length && info.optional) || [];
  const granted = (info.granted || []).filter((p) => !optional.includes(p));
  const row = (
    <ListItemButton
      role="group"
      tabIndex={-1}
      aria-labelledby={`${id}-name`}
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
            <span id={`${id}-summary`}>{info.summary}</span>
            {granted.length > 0 && (
              <Typography component="span" variant="caption" sx={LINE}>
                {t('Allowed: {list}', { list: commas(granted.map(permissionShort)) })}
                <RowAction disabled={!online} onClick={onTakeBack}>
                  {t('Take back')}
                </RowAction>
              </Typography>
            )}
            {info.saved > 0 && (
              <Typography component="span" variant="caption" sx={LINE}>
                {t('Saved for you: {size}', { size: formatBytes(info.saved) })}
                <RowAction disabled={!online} onClick={onClear}>
                  {t('Delete')}
                </RowAction>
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
        slotProps={{ primary: { id: `${id}-name` }, secondary: { component: 'span', sx: { display: 'block' } } }}
      />
      <Switch
        edge="end"
        checked={m.enabled}
        disabled={!online || m.locked}
        onChange={onFlip}
        sx={{ mt: 0.5, flexShrink: 0 }}
        slotProps={{ root: { onClick: (e) => e.stopPropagation() }, input: { 'aria-label': info.name, 'aria-describedby': `${id}-summary` } }}
      />
    </ListItemButton>
  );
  if (!optional.length) return row;
  return (
    <>
      {row}
      <Box role="group" aria-labelledby={`${id}-name ${id}-optional`} sx={{ pb: 1 }}>
        <Typography id={`${id}-optional`} variant="caption" component="div" sx={{ pl: 7.5, pr: 3, fontWeight: 600, color: 'text.secondary' }}>
          {t('Only if you allow it')}
        </Typography>
        {optional.map((p) => (
          <SwitchRow
            key={p}
            title={permissionShort(p)}
            hint={permissionLong(p)}
            checked={(info.granted || []).includes(p)}
            onChange={(on) => onLet(p, on)}
            disabled={!online}
            sx={{ minHeight: 48, py: 0.5, pl: 7.5, pr: 3, gap: 2 }}
          />
        ))}
      </Box>
    </>
  );
}
