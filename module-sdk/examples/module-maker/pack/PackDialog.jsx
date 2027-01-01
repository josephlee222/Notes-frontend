// The last step: which version this is, whether all is well, and what people will be asked. "Pack" hands the zip to the app, which saves it, installs it or asks an admin for it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Divider, Skeleton, Typography } from '@mui/material';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import { commas, Icon, isEnter, reduced, snack, t, trouble } from 'notes-kit/react';
import { packages } from 'notes-sdk';
import { sizeText } from '../details/files.js';
import { permissionOf } from '../details/permissions.js';
import { usePacked } from '../details/usePacked.js';
import { compareVersions, nextVersion } from '../details/version.js';
import { VersionField } from '../details/VersionField.jsx';
import { PLACES } from '../model/catalogue.js';
import { setFields } from '../model/project.js';
import { needsOf } from '../model/uses.js';
import { ProblemsDialog } from '../problems/ProblemsDialog.jsx';
import { ruleProblems } from '../problems/rules.js';
import { problemsNow, useProblems } from '../problems/useProblems.js';
import { packAs } from '../state/store.js';
import { useProject } from '../state/useProject.jsx';
import { GroupName, Sheet, SwitchRow, Tile, useWide } from '../ui/controls.jsx';
import { Checked } from './Checked.jsx';
import { usePackage } from './usePackage.js';

export function PackDialog({ open, close }) {
  const it = useProject();
  const { key, project, change } = it;
  const wide = useWide();
  const last = usePacked();
  const [held, setHeld] = useState(null); // { packed }: what it was before, while the window of the app is open
  const packed = held ? held.packed : last;
  const [typed, setTyped] = useState(null);
  const [source, setSource] = useState(true);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const button = useRef(null);

  // (The version that was packed before isn't packed again under the same number: the app couldn't tell them apart.)
  const version = typed ?? nextVersion(project.version, packed);
  const draft = useMemo(() => setFields(project, { version }), [project, version]);
  const wrong = useMemo(() => ruleProblems(draft).find((p) => p.field === 'version')?.text, [draft]);

  const problems = useProblems().filter((p) => p.field !== 'version');
  const [looked, setLooked] = useState(false);
  useEffect(() => void problemsNow(it).then(() => setLooked(true)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const errors = problems.filter((p) => p.level === 'error').length;

  const { ready, failed, get } = usePackage(draft, { source, wanted: open && !wrong && !held });
  const refused = (!errors && ready && !ready.old && ready.errors) || [];
  const can = looked && !wrong && !errors && !refused.length && !busy;

  const showProblems = async () => (await it.show(ProblemsDialog)) && close();
  async function pack() {
    if (!can) return;
    setBusy(true);
    setSaid('');
    try {
      const made = await get().catch(() => null); // (`failed` says it then)
      if (!made?.file) return;
      setHeld({ packed });
      setTyped(version);
      const offered = packages.offer(made.file, { name: made.name });
      const newer = project.version !== version;
      if (newer) change((p) => setFields(p, { version }));
      it.flush();
      const kept = packAs(key, draft);
      kept.done.catch(() => {});
      const back = async () => {
        if (newer) it.undo();
        await kept.takeBack();
      };
      const { saved, installed, asked } = await offered.catch((e) => back().then(() => Promise.reject(e)));
      if (!saved && !installed && !asked) return void (await back()); // (They looked at it and went back.)
      const words = { name: project.name, version };
      snack(installed ? t('“{name}” {version} is installed', words) : asked ? t('You asked for “{name}” {version}', words) : t('“{name}” {version} is packed', words));
      close(true);
      await kept.done.catch((e) => snack(trouble(e, t('This version could not be put under “Earlier versions”.'))));
    } catch (e) {
      setSaid(whyNot(e));
    } finally {
      setHeld(null);
      setBusy(false);
      button.current?.focus(); // (The window of the app had it.)
    }
  }

  const note = packed
    ? compareVersions(version, packed) < 0
      ? t('That is older than {version}, which was packed last.', { version: packed })
      : compareVersions(version, packed) === 0
        ? t('That one was packed already. With the same number nobody sees that this one is newer.')
        : t('Packed last: {version}', { version: packed })
    : t('This is the first time.');
  const places = PLACES.filter(({ id }) => project.places[id]).map(({ name }) => t(name));
  const size = ready?.size ? sizeText(ready.size) : !failed && !wrong && (!ready || ready.old) && !errors && <Skeleton component="span" width={44} sx={{ display: 'inline-block' }} />;
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Pack the module')}
      width={520}
      actions={
        <>
          <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>
          <Button ref={button} variant="contained" disabled={!can && !busy} aria-busy={busy} onClick={pack} startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <Inventory2Outlined />} sx={{ flex: wide ? 'none' : 1, ...(busy && { pointerEvents: 'none' }) }}>
            {t('Pack')}
          </Button>
        </>
      }
    >
      <Box
        onKeyDown={(e) => {
          if (!isEnter(e) || !(e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          pack();
        }}
        sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 0.5 }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Tile color={project.color} icon={project.icon?.d} size={64} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="h3" variant="body1" sx={{ fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.35, overflowWrap: 'anywhere' }}>{project.name}</Typography>
            <Typography variant="body2" color="textSecondary" component="div">
              {commas(places)}
              {size && ' · '}
              <Box component="span" sx={{ transition: 'opacity 150ms', opacity: ready?.old ? 0.6 : 1 }}>{size}</Box>
            </Typography>
          </Box>
        </Box>

        <Checked problems={problems} looked={looked} onShow={showProblems} />
        {refused.length > 0 && <Refused lines={refused} />}
        <Trouble said={said} failed={failed} onRetry={() => get().catch(() => {})} />

        <VersionField value={version} onChange={setTyped} base={packed} error={wrong} note={note} />

        <Box>
          <GroupName sx={{ mt: 0, mb: 1 }}>{t('It will ask people for')}</GroupName>
          <Asks project={project} />
        </Box>

        <Divider />
        <SwitchRow
          label={t('Put the project into the zip, so that it can be opened and changed again')}
          note={source ? t('Whoever has the zip can open it in the module maker.') : t('Only this copy can be changed from now on.')}
          checked={source}
          onChange={setSource}
        />
      </Box>
    </Sheet>
  );
}

/** What the app said when it didn't take the zip, and what can be done about it. */
const whyNot = (e) =>
  trouble(e, t("The app didn't take the module. Try it again."), {
    unknown_method: t("This app is too old to take modules from here. Reload it. If that doesn't help, it has to be updated first. Your module stays as it is."),
    consent_needed: t('The module maker may not hand over modules any more. Allow it in the settings of the app, under Modules.'),
    not_here: t('Modules can only be packed where the maker has a page of its own. Open it from the menu of the app.'),
    busy: t('The window with a module is open already. Close it first.'),
    no_click: t('That took too long. Press “Pack” once more.'),
  });

/** What went wrong, near the top, and brought into view: who pressed "Pack" may have scrolled past it. */
function Trouble({ said, failed, onRetry }) {
  const box = useRef(null);
  const on = !!(said || failed);
  useEffect(() => {
    if (on) box.current.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }, [on]);
  return (
    <Box ref={box} aria-live="polite" sx={{ '&:empty': { display: 'none' } }}>
      {said ? (
        <Alert severity="error" sx={{ borderRadius: '12px' }}>{said}</Alert>
      ) : (
        failed && (
          <Alert severity="error" sx={{ borderRadius: '12px' }} action={<Button color="inherit" size="small" onClick={onRetry} sx={{ whiteSpace: 'nowrap' }}>{t('Try again')}</Button>}>
            {t("Something that is needed for packing couldn't be loaded. Look whether you are online.")}
          </Alert>
        )
      )}
    </Box>
  );
}

/** What the app would refuse, though nothing is said about it in the list of problems: as it says it. */
const Refused = ({ lines }) => (
  <Alert severity="error" sx={{ borderRadius: '12px' }}>
    {t('The app would not take it like this:')}
    <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5, overflowWrap: 'anywhere' }}>{lines.map((line) => <li key={line}>{line}</li>)}</Box>
  </Alert>
);

function Asks({ project }) {
  const all = useMemo(() => [
    ...Object.keys(needsOf(project)).map((id) => ({ id, ...permissionOf(id) })),
    ...project.network.map((site) => ({ id: site, icon: PublicOutlined, name: site.replace(/^https:\/\//, ''), about: t('Get data or pictures from this website') })),
  ], [project]);
  if (!all.length) return <Ask icon={VerifiedUserOutlined} name={t('Nothing')} about={t('It starts right away, without a question.')} />;
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {all.map(({ id, ...ask }) => <Ask key={id} component="li" {...ask} />)}
    </Box>
  );
}
const Ask = ({ icon, name, about, component }) => (
  <Box component={component} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
    <Icon of={icon} sx={{ fontSize: 22, color: 'text.secondary', flex: 'none' }} />
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{name}</Typography>
      <Typography variant="caption" color="textSecondary" component="div">{about}</Typography>
    </Box>
  </Box>
);
