import { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, Skeleton, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import InstallMobileOutlined from '@mui/icons-material/InstallMobileOutlined';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { hiddenSx } from '../components/hiddenSx';
import { SwitchRow } from '../components/SwitchRow';
import { usePhone } from '../components/usePhone';
import { formatBytes } from '../format';
import { sentences, t } from '../i18n';
import { DUR, EASE, Morph, useMotionNav } from '../motion';
import { saveFile } from '../saveFile';
import { useLoad } from '../useReset';
import { questionWords } from './installQuestions';
import { useModuleSwitch } from './useModuleSwitch';
import { modulePath, pageSlot, translated } from './custom/info';
import { permissionIcon } from './custom/permissionIcons';
import { permissionLong, permissionShort, slotText } from './custom/words';

// The window waits so long for the server's answer before it opens: a quick one is all there at once, and only a slow one
// needs something to look at meanwhile.
const PATIENCE = 300;
const SAID_SAVED = 2000;

/**
 * A module package that a module made and offers (packages.offer, see custom/bridge.js): what is in it, as the server read it, and
 * what the person can do with it: save the zip, or install it if they are an admin. The module only hears how it ended.
 * One window for one package, so what it knows is never about another.
 *   from      the id of the module that offers it
 *   onClose({ saved, installed })   installed: the version, or null
 */
export default function PackageOffer({ open, from, file, name, onClose }) {
  const { user } = useAuth();
  const phone = usePhone();
  const nav = useMotionNav();
  const switchModule = useModuleSwitch();
  const id = useId();
  const main = useRef(null);
  const admin = !!user?.is_admin;
  const [before] = useState(user?.modules); // as it was before anything was installed from here
  const { data: info, error, cause, reload } = useLoad(true, () => Api.offeredPackage(from, file).then((r) => translated({ custom: r.result }).custom), []);
  const [slow, setSlow] = useState(false);
  const [step, setStep] = useState('ready'); // what the person did with it: 'ready' -> 'working' -> 'installed'
  const [problem, setProblem] = useState(''); // why it couldn't be installed, or not switched on afterwards
  const [wanted, setWanted] = useState(true); // the switch
  const [installed, setInstalled] = useState(null);
  const [on, setOn] = useState(false); // whether the person has it on, once it is installed
  const [saved, setSaved] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const saying = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  const done = step === 'installed';
  useEffect(() => {
    if (done) main.current?.focus();
  }, [done]);

  const phase = step !== 'ready' ? step : info ? 'ready' : error ? 'wrong' : 'checking';
  const working = phase === 'working';
  const mine = info && before?.find((m) => m.id === info.id); // how they have it now
  const offForAll = !mine || mine.reason === 'admin_off'; // (a new module starts off)
  const hasPage = !!pageSlot(info) && info.id !== from;

  const close = () => !working && onClose({ saved, installed });
  const save = () => {
    saveFile(file, name);
    setSaved(true);
    setJustSaved(true);
    clearTimeout(saying.current);
    saying.current = setTimeout(() => setJustSaved(false), SAID_SAVED);
  };
  const install = async () => {
    if (working) return;
    setProblem('');
    setStep('working');
    let version;
    let isOn = !!mine?.enabled;
    try {
      const answer = await Api.installModule(file, { id: info.id, sure: true });
      version = answer.installed.version;
      if (!isOn && wanted) {
        try {
          if (answer.modules.find((m) => m.id === info.id)?.policy === 'off') await Api.setModulePolicy(info.id, 'available');
          await switchModule(info.id, true);
          isOn = true;
        } catch (e) {
          setProblem(sentences(t('{name} is still off.', { name: info.name }), e.message));
        }
      }
    } catch (e) {
      setProblem(e.message);
      setStep('ready');
      return;
    }
    setInstalled(version);
    setOn(isOn);
    setStep('installed');
  };

  const question = info?.code && admin ? questionWords({ ...info, installed: info.installed.version }) : null;
  const state = question ? question[1] : admin ? t('The server checked it. Ready to install.') : t('The server checked it.');
  const title =
    phase === 'wrong' ? (cause?.code === 'bad_package' ? t("This file can't be installed") : t("The server couldn't check it")) : done ? t('{name} {version} is installed', { name: info.name, version: installed }) : info?.name || name;
  const about = () => {
    if (phase === 'wrong') return name;
    if (!info) return t('The server is checking it…');
    if (done && on && !mine?.enabled) return pageSlot(info) ? t("It's in the menu now.") : t("It's switched on for you.");
    if (done && !on && offForAll) return t('Choose who can use it in Admin › Features.');
    const was = info.installed?.version;
    return `${was && was !== info.version ? t('Version {from} to {to}', { from: was, to: info.version }) : t('Version {version}', { version: info.version })} · ${formatBytes(file.size)}`;
  };
  // What a screen reader is told as it happens. (What is there as the window opens is read with its title.)
  const news = { checking: t('The server is checking it…'), wrong: error, ready: problem || (saved ? t('Saved') : state), working: t('Installing…'), installed: sentences(`${title}.`, problem || about()) }[phase];

  const closeButton = (
    <Button key="close" onClick={close} disabled={working} ref={done && !(on && hasPage) ? main : undefined}>
      {phase === 'checking' || (phase === 'ready' && admin && !saved) || working ? t('Cancel') : t('Close')}
    </Button>
  );
  const saveButton = info && !done && (
    <Button key="save" variant={admin ? 'outlined' : 'contained'} onClick={save} disabled={working} sx={admin ? { borderColor: 'action.disabled' } : undefined}>
      {/* (Both in one place, so the button stays as wide as it is.) */}
      <Box component="span" sx={{ display: 'grid', justifyItems: 'center', whiteSpace: 'nowrap', '& > *': { gridArea: '1 / 1', display: 'flex', alignItems: 'center', gap: 1, ml: -0.5 }, '& svg': { fontSize: 20 } }}>
        <span style={{ visibility: justSaved ? 'hidden' : 'visible' }}>
          <DownloadRounded />
          {t('Save zip')}
        </span>
        <span style={{ visibility: justSaved ? 'visible' : 'hidden' }}>
          <CheckRounded className={justSaved ? 'anim-pop-in' : undefined} />
          {t('Saved')}
        </span>
      </Box>
    </Button>
  );
  // While it installs the button keeps the focus, and does nothing.
  const mainButton = done
    ? on &&
      hasPage && (
        <Button
          key="open"
          className="main"
          ref={main}
          variant="contained"
          onClick={() => {
            close();
            nav.go(modulePath(info.id), 'fade');
          }}
        >
          {t('Open')}
        </Button>
      )
    : phase === 'wrong'
      ? cause?.code !== 'bad_package' && (
          <Button key="again" className="main" variant="contained" onClick={reload}>
            {t('Try again')}
          </Button>
        )
      : info &&
        admin && (
          <Button key="install" className="main" variant="contained" onClick={install} aria-disabled={working} startIcon={working ? <CircularProgress size={20} color="inherit" /> : <InstallMobileOutlined />}>
            {question ? question[2] : info.installed ? t('Update') : t('Install')}
          </Button>
        );

  return (
    <Dialog
      open={open && (phase !== 'checking' || slow)}
      onClose={close}
      fullWidth
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-about ${id}-state`}
      aria-busy={working || phase === 'checking'}
      slotProps={{ paper: { sx: { maxWidth: 'max(480px, 30rem)', m: { xs: 3, sm: 4 }, width: { xs: 'calc(100% - 48px)', sm: 'calc(100% - 64px)' }, maxHeight: { xs: 'calc(100% - 48px)', sm: 'calc(100% - 64px)' } }, 'data-testid': 'package-offer' } }}
    >
      <Morph on={`${phase} ${problem}`} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {/* (It fades out where it goes on below: what else a module asks for mustn't be missed.) */}
        <DialogContent sx={{ p: 3, maskImage: 'linear-gradient(#000 calc(100% - 24px), transparent)' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {phase === 'checking' ? <Skeleton variant="rounded" width={56} height={56} sx={{ borderRadius: '16px', flex: 'none' }} /> : <Tile icon={info?.icon} wrong={phase === 'wrong'} done={done} />}
            <Box sx={{ minWidth: 0 }}>
              <Typography id={`${id}-title`} variant="h6" component="h2" sx={{ lineHeight: 1.3, overflowWrap: 'anywhere' }}>
                {title}
              </Typography>
              <Typography id={`${id}-about`} variant="body2" color="textSecondary" sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>
                {about()}
              </Typography>
            </Box>
          </Box>
          {phase === 'checking' && (
            <Box aria-hidden sx={{ mt: 3, display: 'grid', gap: 2 }}>
              <Skeleton variant="rounded" height={48} sx={{ borderRadius: '12px' }} />
              <Skeleton variant="rounded" height={40} sx={{ borderRadius: '12px' }} />
            </Box>
          )}
          {phase === 'wrong' && (
            <Line id={`${id}-state`} tone="error" Icon={ErrorOutlineRounded}>
              {error}
            </Line>
          )}
          {done && problem && (
            <Line tone="error" Icon={ErrorOutlineRounded}>
              {problem}
            </Line>
          )}
          {info && !done && (
            <div className={slow ? 'anim-fade-in' : undefined}>
              {problem ? (
                <Line id={`${id}-state`} tone="error" Icon={ErrorOutlineRounded}>
                  {problem}
                </Line>
              ) : (
                <Line id={`${id}-state`} tone={question ? null : 'success'} Icon={question ? InfoOutlined : CheckCircleOutlineRounded}>
                  {state}
                </Line>
              )}
              {!admin && (
                <Typography variant="body2" color="textSecondary" sx={{ mt: 1.5 }}>
                  {t('An admin can install it in Admin › Features.')}
                </Typography>
              )}
              <Asks info={info} />
              {admin && !mine?.enabled && (
                <Box sx={{ mt: 2.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                  <SwitchRow
                    title={t('Switch it on for me')}
                    hint={wanted || !offForAll ? t('Others can turn it on in Settings') : t('Off for everyone until you change that in Admin › Features')}
                    checked={wanted}
                    onChange={setWanted}
                    disabled={working}
                  />
                </Box>
              )}
            </div>
          )}
        </DialogContent>
        <DialogActions
          disableSpacing
          sx={{ p: 3, pt: 0, gap: 1, '& .MuiButton-root': { borderRadius: '99px' }, ...(phone && { flexWrap: 'wrap', rowGap: 1.25, '& > *': { flex: '1 1 40%' }, '& > .main': { flexBasis: '100%', minHeight: 48 } }) }}
        >
          {/* (On a phone the main one is above the others, for the keyboard too.) */}
          {phone ? [mainButton, closeButton, saveButton] : [closeButton, saveButton, mainButton]}
        </DialogActions>
      </Morph>
      <Box role="status" sx={hiddenSx}>
        {news}
      </Box>
    </Dialog>
  );
}

/** The module's icon: an .svg has one colour, which is the app's here as in the menu (see iconFor() in custom/info.js); a .png is as it is. */
function Tile({ icon, wrong, done }) {
  const [broken, setBroken] = useState(false);
  const mask = icon?.startsWith('data:image/svg') && `url("${icon}") center / contain no-repeat`;
  return (
    <Box sx={{ position: 'relative', flex: 'none', width: 56, height: 56 }}>
      {icon && !mask && !broken ? (
        <Box component="img" src={icon} alt="" onError={() => setBroken(true)} sx={{ display: 'block', width: 56, height: 56, borderRadius: '22%', objectFit: 'contain' }} />
      ) : (
        <Box sx={{ width: 56, height: 56, borderRadius: '16px', display: 'grid', placeItems: 'center', ...(wrong ? { bgcolor: 'action.hover', color: 'text.secondary' } : { bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText' }) }}>
          {mask ? <Box aria-hidden sx={{ width: 32, height: 32, bgcolor: 'currentColor' }} style={{ mask, WebkitMask: mask }} /> : <ExtensionOutlined sx={{ fontSize: 32 }} />}
        </Box>
      )}
      {done && <Tick />}
    </Box>
  );
}

/** A tick on the icon's corner: it pops up, and is then drawn. */
function Tick() {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden
      sx={{
        position: 'absolute',
        right: -8,
        bottom: -8,
        width: 28,
        height: 28,
        p: '4px',
        borderRadius: '50%',
        bgcolor: 'success.main',
        color: 'success.contrastText',
        '@keyframes tickIn': { from: { transform: 'scale(0)' } },
        '@keyframes tickDrawn': { from: { strokeDashoffset: 1 } },
        animation: `tickIn ${DUR.medium2}ms ${EASE.emphasizedDecelerate} ${DUR.short3}ms backwards`,
        '& path': { strokeDasharray: 1, animation: `tickDrawn ${DUR.medium1}ms ${EASE.standard} ${DUR.medium3}ms backwards` },
        '@media (prefers-reduced-motion: reduce)': { '&, & path': { animation: 'none' } },
      }}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </Box>
  );
}

/** One line on how it stands. tone: 'success', 'error' or nothing. */
function Line({ tone, Icon, id, children }) {
  return (
    <Box
      id={id}
      sx={[
        { display: 'flex', gap: 1.25, mt: 3, px: 1.75, py: 1.25, borderRadius: '12px', fontSize: '0.8125rem', lineHeight: '1.25rem', fontWeight: 500, overflowWrap: 'anywhere', bgcolor: 'action.hover' },
        !!tone && (({ palette }) => ({ bgcolor: alpha(palette[tone].main, palette.mode === 'dark' ? 0.18 : 0.12), color: palette[tone][palette.mode === 'dark' ? 'light' : 'dark'] })),
      ]}
    >
      <Icon fontSize="small" />
      {children}
    </Box>
  );
}

/** What the module may do and where it shows. What its installed version doesn't ask for is marked. */
function Asks({ info }) {
  const { installed: was } = info;
  const heading = { mt: 2.5, mb: 1, fontWeight: 600, color: 'text.secondary' };
  return (
    <>
      <Typography variant="body2" component="h3" sx={heading}>
        {info.permissions.length ? t('It may') : t('It asks for nothing')}
      </Typography>
      <Box component="ul" hidden={!info.permissions.length} sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.5, '&[hidden]': { display: 'none' } }}>
        {info.permissions.map((p) => {
          const Icon = permissionIcon(p);
          return (
            <Box component="li" key={p} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
              <Icon sx={{ mt: 0.5, color: 'text.secondary' }} />
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography sx={{ fontSize: '0.9375rem', fontWeight: 500 }}>{permissionShort(p)}</Typography>
                <Typography variant="body2" color="textSecondary">
                  {was && !was.permissions.includes(p) && (
                    <Box component="span" sx={{ color: 'primary.main', fontWeight: 600 }}>
                      {t('New since {version}', { version: was.version })}
                      {' · '}
                    </Box>
                  )}
                  {permissionLong(p)}
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>
      <Typography variant="body2" component="h3" sx={heading}>
        {t('Where it shows')}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        {info.slots.map((s, i) => (
          // (A page that is called what the module is needs no name here.)
          <Chip key={i} size="small" variant="outlined" label={slotText(s.type === 'page' && s.title === info.name ? { ...s, title: '' } : s)} />
        ))}
      </Box>
    </>
  );
}
