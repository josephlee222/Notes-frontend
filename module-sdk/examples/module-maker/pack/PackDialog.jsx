// The last step: which version this is, whether all is well, and what people will be asked. "Pack" hands the zip to the app, which saves it, installs it or asks an admin for it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Divider, Skeleton, Typography } from '@mui/material';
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
import { askedText, useAsked } from '../state/asked.js';
import { packAs } from '../state/store.js';
import { useProject } from '../state/useProject.jsx';
import { BusyButton } from '../ui/BusyButton.jsx';
import { GroupName, Sheet, SwitchRow, Tile, useWide } from '../ui/controls.jsx';
import { Note } from '../ui/Note.jsx';
import { Checked } from './Checked.jsx';
import { usePackage } from './usePackage.js';

export function PackDialog({ open, close }) {
  const it = useProject();
  const { key, project, change } = it;
  const wide = useWide();
  const last = usePacked();
  const [held, setHeld] = useState(null); // { packed }: what it was before, while the window of the app is open
  const packed = held ? held.packed : last;
  const asked = useAsked()(project.id, packed);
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
      snack(installed ? t('“{name}” {version} installed', words) : asked ? t('“{name}” {version} requested', words) : t('“{name}” {version} exported', words));
      close(true);
      await kept.done.catch((e) => snack(trouble(e, t("Couldn't save this version to “Version history”"))));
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
      ? t('Older than last export ({version})', { version: packed })
      : compareVersions(version, packed) === 0
        ? t('Already exported. Use a higher number for updates.')
        : t('Last exported: {version}', { version: packed })
    : t('Not exported');
  const places = PLACES.filter(({ id }) => project.places[id]).map(({ name }) => t(name));
  const size = ready?.size ? sizeText(ready.size) : !failed && !wrong && (!ready || ready.old) && !errors && <Skeleton component="span" width={44} sx={{ display: 'inline-block' }} />;
  return (
    <Sheet
      open={open}
      onClose={() => close()}
      title={t('Export module')}
      width={520}
      actions={
        <>
          <Button color="inherit" onClick={() => close()}>{t('Cancel')}</Button>
          <BusyButton ref={button} variant="contained" disabled={!can && !busy} busy={busy} onClick={pack} startIcon={<Inventory2Outlined />} sx={{ flex: wide ? 'none' : 1 }}>{t('Export')}</BusyButton>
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

        {asked && (
          <Note sx={{ mt: 0 }}>
            {askedText(asked)} · {asked.version}
            {asked.answer && <Box sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{asked.answer}</Box>}
          </Note>
        )}
        <VersionField value={version} onChange={setTyped} base={packed} error={wrong} note={note} />

        <Box>
          <GroupName sx={{ mt: 0, mb: 1 }}>{t('Permissions')}</GroupName>
          <Asks project={project} />
        </Box>

        <Divider />
        <SwitchRow
          label={t('Include project')}
          note={source ? t('Anyone with the package can open and edit it.') : t("The package can't be edited, only this copy.")}
          checked={source}
          onChange={setSource}
        />
      </Box>
    </Sheet>
  );
}

/** What the app said when it didn't take the zip, and what can be done about it. */
const whyNot = (e) =>
  trouble(e, t("Couldn't export module. Try again."), {
    unknown_method: t('Newer app version required. Reload the app or ask an admin to update it.'),
    consent_needed: t('“Export modules” is off. Allow it in Settings › Features.'),
    not_here: t('To export, open the module maker from the app menu.'),
    busy: t('Close the other module window first.'),
    no_click: t('Try again in a moment.'), // (the last press was long ago, or it is the one that closed the app's window)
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
            {t("Couldn't load export files. Check your connection.")}
          </Alert>
        )
      )}
    </Box>
  );
}

/** What the app would refuse, though nothing is said about it in the list of problems: as it says it. */
const Refused = ({ lines }) => (
  <Alert severity="error" sx={{ borderRadius: '12px' }}>
    {t('Rejected by the app:')}
    <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5, overflowWrap: 'anywhere' }}>{lines.map((line) => <li key={line}>{line}</li>)}</Box>
  </Alert>
);

function Asks({ project }) {
  const all = useMemo(() => [
    ...Object.keys(needsOf(project)).map((id) => ({ id, ...permissionOf(id) })),
    ...project.network.map((site) => ({ id: site, icon: PublicOutlined, name: site.replace(/^https:\/\//, ''), about: t('Load and send data') })),
  ], [project]);
  if (!all.length) return <Ask icon={VerifiedUserOutlined} name={t('No permissions needed')} about={t('Starts without asking')} />;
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
