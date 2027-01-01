import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import SendOutlined from '@mui/icons-material/SendOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import { Api } from '../api';
import { formatBytes, formatDate } from '../format';
import { commas, localized, num, serverText, t, tn } from '../i18n';
import { lazyDialog } from '../lazyDialog';
import { DUR, EASE, Morph, reducedMotion, TIMING } from '../motion';
import InstallQuestion from './InstallQuestion';
import { isQuestion } from './installQuestions';
import { hasGallery } from './galleryAdmin';
import PolicyPicker from './PolicyPicker';
import { translated } from './custom/info';
import { permissionShort, slotText } from './custom/words';

const ModuleActivity = lazyDialog(() => import('./ModuleActivity'));
const ModuleWebhook = lazyDialog(() => import('./ModuleWebhook'));

const enterSx = {
  '@keyframes moduleIn': { from: { opacity: 0, transform: 'translateY(8px) scale(0.98)' }, to: { opacity: 1, transform: 'none' } },
  animation: `moduleIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} both`,
  '@media (prefers-reduced-motion: reduce)': { animation: `moduleIn ${DUR.short2}ms linear both`, '@keyframes moduleIn': { from: { opacity: 0 }, to: { opacity: 1 } } },
};

function ModuleIcon({ info }) {
  const [broken, setBroken] = useState(false);
  if (info.icon && info.base && !broken) {
    return <Box component="img" src={info.base + info.icon} alt="" onError={() => setBroken(true)} sx={{ width: 24, height: 24, flex: 'none', borderRadius: '6px' }} />;
  }
  return <ExtensionOutlined sx={{ color: 'text.secondary' }} />;
}

// What went wrong with a zip, where the button is that was used for it, and in view.
function Problem({ problem, onClose, sx }) {
  const box = useRef(null);
  useEffect(() => {
    // Once the card has grown to hold it (see Morph): until then there is nothing to scroll to.
    const show = setTimeout(() => box.current.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }), TIMING.fold.enter);
    return () => clearTimeout(show);
  }, [problem]);
  return (
    <Alert ref={box} severity="error" onClose={onClose} sx={{ borderRadius: '12px', overflowWrap: 'anywhere', scrollMargin: '16px', ...sx }}>
      {problem.title && <AlertTitle sx={{ fontSize: 'inherit', fontWeight: 600, mb: 0.25 }}>{problem.title}</AlertTitle>}
      {problem.text}
    </Alert>
  );
}

// The answers that are about the file itself: not a module, or one with a mistake in it.
const FAULTY = [400, 413, 422];
const TOP = 'install'; // the button above the list, among the ids of the modules

/**
 * Admin › Features › Custom modules: install a module from its zip, update it (a newer version from a zip),
 * go back after an update, see what it did (Activity) and how
 * its webhook is doing, remove it, and set its policy like a built-in module. A
 * new module starts off.
 *   change(null, request)   sends something the server answers with the new list (see changeQueue.js)
 */
export default function CustomModulesAdmin({ list, change, setPolicy, toast }) {
  const picker = useRef(null);
  const target = useRef(TOP); // whose button opened the picker: TOP or a module's id
  const button = useRef(null); // that button
  const [busy, setBusy] = useState(null); // { at, zip } while something is on its way: a zip, or another change of a module
  const [problem, setProblem] = useState(null); // { at, title, text }: what went wrong, under the button that was used
  const [asking, setAsking] = useState(null); // see InstallQuestion, and { at, file } to send it again
  // The module each window is about; it stays while the window closes.
  const [removing, setRemoving] = useState({ open: false, module: null });
  const [activity, setActivity] = useState({ open: false, module: null });
  const [webhook, setWebhook] = useState({ open: false, module: null });

  const gone = removing.module;
  const closeRemoving = () => setRemoving((r) => ({ ...r, open: false }));

  const sending = (at) => busy?.zip && busy.at === at;
  const pick = (at) => (e) => {
    target.current = at;
    button.current = e.currentTarget;
    picker.current.click();
  };
  const install = async (file, at, sure = false) => {
    if (!file) return;
    setProblem(null);
    setBusy({ at, zip: true });
    let installed, failed;
    try {
      const modules = await change(null, async () => {
        const r = await Api.installModule(file, { id: at === TOP ? null : at, sure });
        installed = r.installed;
        return r.modules;
      });
      const m = translated(modules.find((x) => x.id === installed.id));
      const what = { name: m?.name || installed.id, version: installed.version };
      toast(m?.policy === 'off' ? t('{name} {version} installed. Choose who can use it below.', what) : t('{name} {version} installed', what));
    } catch (e) {
      failed = e;
    }
    // The buttons were off meanwhile, so the keyboard goes back to where it was (and after the question too, which may
    // still be fading).
    flushSync(() => setBusy(null));
    if (document.activeElement.matches('body, [role=dialog] *')) button.current?.focus({ preventScroll: true });
    if (!failed) return;
    if (isQuestion(failed) && !sure) setAsking({ ...failed.data, name: localized(failed.data, 'name'), open: true, at, file, on: list.find((m) => m.id === at)?.name });
    else setProblem({ at, title: FAULTY.includes(failed.status) && t("This file can't be installed"), text: failed.message });
  };
  const act = async (m, run, done) => {
    setProblem(null);
    setBusy({ at: m.id });
    try {
      await change(null, run);
      toast(done);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Box component="section" aria-labelledby="custom-modules" sx={{ mt: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
        <Typography id="custom-modules" variant="subtitle1" component="h2" sx={{ flex: 1, fontWeight: 600 }}>
          {t('Custom modules')}
        </Typography>
        <Button
          variant="outlined"
          startIcon={sending(TOP) ? <CircularProgress size={18} /> : <UploadFileOutlined />}
          disabled={!!busy}
          onClick={pick(TOP)}
          sx={{ borderRadius: '99px', textTransform: 'none' }}
        >
          {t('Install module')}
        </Button>
        <input
          ref={picker}
          type="file"
          accept=".zip,application/zip"
          hidden
          data-testid="module-file"
          onChange={(e) => {
            install(e.target.files?.[0], target.current);
            e.target.value = '';
          }}
        />
      </Box>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        {t("Add features made outside this app from a module's zip file. A module runs in its own sandbox, apart from the app and its sign-in, and asks each person before it uses their notes. Install only modules you trust: one that can read notes could also pass them on.")}
      </Typography>
      {problem?.at === TOP && <Problem problem={problem} onClose={() => setProblem(null)} sx={{ mb: 2, ...enterSx }} />}
      <Stack spacing={1.5}>
        {list.length === 0 && (
          <Typography variant="body2" color="textSecondary" sx={{ py: 3, textAlign: 'center', border: 1, borderColor: 'divider', borderStyle: 'dashed', borderRadius: '16px' }}>
            {t('No custom modules installed.')}
          </Typography>
        )}
        {list.map((m) => {
          const info = m.custom;
          const date = formatDate(new Date(info.installed_at), { day: 'numeric', month: 'short', year: 'numeric' });
          return (
            <Card key={m.id} component={Morph} on={problem?.at === m.id} variant="outlined" sx={{ borderRadius: '16px', p: 2, ...enterSx }} data-module={m.id}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Box sx={{ pt: 0.25 }}>
                  <ModuleIcon key={info.base + (info.icon || '')} info={info} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }} noWrap>
                    {m.name}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" component="div">
                    {t('Version {version}', { version: info.version })} · {formatBytes(info.size)} ·{' '}
                    {info.installed_by ? t('installed {date} by {name}', { date, name: info.installed_by }) : t('installed {date}', { date })}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" component="div">
                    {tn(m.users_total, '{on} of {n} person has it on', '{on} of {n} people have it on', { on: num(m.users_on) })}
                    {info.saved?.people > 0 && ` · ${tn(info.saved.people, 'keeps {size} for {n} person', 'keeps {size} for {n} people', { size: formatBytes(info.saved.bytes) })}`}
                  </Typography>
                  {info.webhook?.last_error && (
                    <Typography variant="caption" color="error" component="div" sx={{ overflowWrap: 'anywhere' }}>
                      {t('Webhook: {error}', { error: serverText(info.webhook.last_error) })}
                    </Typography>
                  )}
                  {info.summary && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {info.summary}
                    </Typography>
                  )}
                </Box>
              </Box>
              {info.files_missing && (
                <Alert severity="warning" sx={{ mt: 1.5, borderRadius: '12px' }}>
                  {t("Its files are missing on the server, so it can't be opened. Install its zip file again: its settings and saved data are still there.")}
                </Alert>
              )}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }} aria-label={t('What it can do')}>
                {info.permissions.length === 0 && <Chip size="small" variant="outlined" label={t("Doesn't use your notes")} />}
                {info.permissions.map((p) => (
                  <Chip key={p} size="small" variant="outlined" label={permissionShort(p)} />
                ))}
              </Box>
              {info.optional?.length > 0 && (
                <Typography variant="caption" color="textSecondary" component="div" sx={{ mt: 1 }}>
                  {t('May ask for later: {list}', { list: commas(info.optional.map(permissionShort)) })}
                </Typography>
              )}
              <Typography variant="caption" color="textSecondary" component="div" sx={{ mt: 1 }}>
                {t('Shows as: {places}', { places: info.slots.map(slotText).join(' · ') })}
              </Typography>
              <PolicyPicker policy={m.policy} name={m.name} disabled={busy?.at === m.id} onChange={(v) => setPolicy(m, v)} />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.5, sm: 1 }, mt: 1.5, mx: -1, '& .MuiButton-root': { px: 1, minWidth: 0 } }}>
                <Button size="small" startIcon={<HistoryRounded />} onClick={() => setActivity({ open: true, module: m })} sx={{ textTransform: 'none' }}>
                  {t('Activity')}
                </Button>
                {info.webhook && (
                  <Button size="small" startIcon={<SendOutlined />} onClick={() => setWebhook({ open: true, module: m })} sx={{ textTransform: 'none' }}>
                    {t('Webhook')}
                  </Button>
                )}
                <Button size="small" startIcon={sending(m.id) ? <CircularProgress size={18} /> : <UploadFileOutlined />} disabled={!!busy} onClick={pick(m.id)} sx={{ textTransform: 'none' }}>
                  {t(info.files_missing ? 'Install again' : 'Update')}
                </Button>
                {info.can_undo && (
                  <Button size="small" disabled={!!busy} onClick={() => act(m, () => Api.undoModuleUpdate(m.id), t('{name} is back to the previous version', { name: m.name }))} sx={{ textTransform: 'none' }}>
                    {t('Undo update')}
                  </Button>
                )}
                <Button size="small" color="error" disabled={!!busy} onClick={() => setRemoving({ open: true, module: m })} sx={{ textTransform: 'none', ml: 'auto' }}>
                  {t('Remove')}
                </Button>
              </Box>
              {problem?.at === m.id && <Problem problem={problem} onClose={() => setProblem(null)} sx={{ mt: 1.5 }} />}
            </Card>
          );
        })}
      </Stack>
      <InstallQuestion
        asking={asking}
        onClose={() => setAsking((a) => ({ ...a, open: false }))}
        onYes={() => {
          if (!asking.open) return; // the second click of a double one
          setAsking((a) => ({ ...a, open: false }));
          install(asking.file, asking.at, true);
        }}
      />
      <ModuleWebhook open={webhook.open} module={webhook.module} onClose={() => setWebhook((w) => ({ ...w, open: false }))} />
      <ModuleActivity open={activity.open} module={activity.module} onClose={() => setActivity((a) => ({ ...a, open: false }))} />
      <Dialog open={removing.open} onClose={closeRemoving} fullWidth maxWidth="xs">
        <DialogTitle>{t('Remove {name}?', { name: gone?.name || '' })}</DialogTitle>
        <DialogContent>
          <Typography color="textSecondary">
            {gone?.custom.saved?.people > 0
              ? tn(
                  gone.custom.saved.people,
                  "It disappears for everyone, with its files and everyone's setting for it, and what it keeps for {n} person ({size}) is deleted. Notes stay as they are.",
                  "It disappears for everyone, with its files and everyone's setting for it, and what it keeps for {n} people ({size}) is deleted. Notes stay as they are.",
                  { size: formatBytes(gone.custom.saved.bytes) },
                )
              : t("It disappears for everyone, with its files and everyone's setting for it. Notes stay as they are.")}
          </Typography>
          {hasGallery(gone?.custom) && (
            <Typography color="textSecondary" sx={{ mt: 1.5 }}>
              {t('What people shared in its gallery is deleted too.')}
            </Typography>
          )}
          {gone?.custom.saved?.people > 0 && (
            <Typography color="textSecondary" sx={{ mt: 1.5 }}>
              {t('To hide it and keep what it saved, set it to Off instead.')}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={closeRemoving}>
            {t('Cancel')}
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              if (!removing.open) return; // the second click of a double one
              closeRemoving();
              act(gone, () => Api.removeModule(gone.id), t('{name} removed', { name: gone.name }));
            }}
          >
            {t('Remove')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
