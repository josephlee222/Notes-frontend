import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, Skeleton, Typography } from '@mui/material';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import InstallMobileOutlined from '@mui/icons-material/InstallMobileOutlined';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import SendOutlined from '@mui/icons-material/SendOutlined';
import { Api } from '../api';
import { useAuth } from '../AuthContext';
import { aboveKeyboard } from '../components/edges';
import { hiddenSx } from '../components/hiddenSx';
import { SwitchRow } from '../components/SwitchRow';
import { usePhone } from '../components/usePhone';
import { formatBytes } from '../format';
import { sentences, t } from '../i18n';
import { lazyDialog } from '../lazyDialog';
import { Morph, reducedMotion, useMotionNav } from '../motion';
import { saveFile } from '../saveFile';
import { useLoad } from '../useReset';
import { Standing, WhatFor } from './AskStep';
import { questionWords } from './installQuestions';
import { Asks, standing, withAsk } from './packageAsks';
import { About, Line, Tile } from './PackageParts';
import { useModuleSwitch } from './useModuleSwitch';
import { useHeldPresses } from './custom/heldPresses';
import { modulePath, pageSlot, translated } from './custom/info';

const TryModule = lazyDialog(() => import('../trying/TryModule'));

// The window waits so long for the server's answer before it opens: a quick one is all there at once, and only a slow one
// needs something to look at meanwhile.
const PATIENCE = 300;
const SAID_SAVED = 2000;

/**
 * A module package that a module made and offers (packages.offer, see custom/bridge.js): what is in it, as the server read it, and
 * what the person can do with it: save the zip, and install it if they are an admin or ask an admin for it if they aren't. The module
 * only hears how it ended. One window for one package, so what it knows is never about another.
 *   from      the id of the module that offers it
 *   onClose({ saved, installed, asked })   installed and asked: the version, or null
 */
export default function PackageOffer({ open, from, file, name, onClose }) {
  const { user, updateUser } = useAuth();
  const phone = usePhone();
  const nav = useMotionNav();
  const switchModule = useModuleSwitch();
  const id = useId();
  const main = useRef(null);
  const admin = !!user?.is_admin;
  const [before] = useState(user?.modules); // as it was before anything was installed from here
  const { data: info, setData: setInfo, error, cause, reload } = useLoad(true, () => Api.offeredPackage(from, file).then((r) => translated({ custom: r.result }).custom), []);
  const [slow, setSlow] = useState(false);
  const [step, setStep] = useState('ready'); // what the person did with it: 'ready' -> 'working' -> 'installed' or 'asked'
  const [problem, setProblem] = useState(''); // why it couldn't be installed or asked for, or not switched on afterwards
  const [wanted, setWanted] = useState(true); // the switch
  const [installed, setInstalled] = useState(null);
  const [words, setWords] = useState(''); // for the admin
  const [asked, setAsked] = useState(null);
  const [on, setOn] = useState(false); // whether the person has it on, once it is installed
  const [saved, setSaved] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [trying, setTrying] = useState(false);
  const saying = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  useHeldPresses(open && info);
  const done = step === 'installed' || step === 'asked';
  useEffect(() => {
    if (done) main.current?.focus();
  }, [done]);
  // (Who pressed the button under a long list doesn't see the line above it.)
  useEffect(() => {
    if (problem) document.getElementById(`${id}-state`)?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [problem, id]);

  const phase = step !== 'ready' ? step : info ? 'ready' : error ? 'wrong' : 'checking';
  const working = phase === 'working';
  const mine = info && before?.find((m) => m.id === info.id); // how they have it now
  const offForAll = !mine || mine.reason === 'admin_off'; // (a new module starts off)
  const hasPage = !!pageSlot(info) && info.id !== from;
  const stands = info && !admin ? standing(info) : null; // (for who can only ask for it)

  const close = () => !working && onClose({ saved, installed, asked });
  const leave = (_, why) => (why === 'backdropClick' && words && !done) || close(); // (What was written isn't lost to a tap beside the window.)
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
  const send = async () => {
    if (working) return;
    setProblem('');
    setStep('working');
    try {
      const ask = await Asks.ask(from, file, words.trim());
      updateUser((u) => ({ ...u, asked: withAsk(u.asked, ask) }));
      setAsked(ask.version);
      setStep('asked');
    } catch (e) {
      setProblem(e.message);
      setStep('ready');
    }
  };
  const takeBack = async () => {
    setProblem('');
    try {
      const left = await Asks.takeBack(info.asked.ask);
      updateUser((u) => ({ ...u, asked: left }));
      flushSync(() => setInfo({ ...info, asked: null }));
      main.current.focus(); // (The button that was pressed is gone, and now there is this one.)
    } catch (e) {
      if (e.code === 'gone') reload();
      else setProblem(e.message);
    }
  };

  const question = info?.code && admin ? questionWords({ ...info, installed: info.installed.version }) : null;
  const state = question ? question[1] : admin ? t('The server checked it. Ready to install.') : t('The server checked it.');
  const title =
    phase === 'wrong' ? (cause?.code === 'bad_package' ? t("This file can't be installed") : t("The server couldn't check it")) : installed ? t('{name} {version} is installed', { name: info.name, version: installed }) : asked ? t('Asked for {name} {version}', { name: info.name, version: asked }) : info?.name || name;
  const about = () => {
    if (phase === 'wrong') return name;
    if (!info) return t('The server is checking it…');
    if (asked) return t('The answer shows in Settings › Features.');
    if (done && on && !mine?.enabled) return pageSlot(info) ? t("It's in the menu now.") : t("It's switched on for you.");
    if (done && !on && offForAll) return t('Choose who can use it in Admin › Features.');
    const was = info.installed?.version;
    return `${was && was !== info.version ? t('Version {from} to {to}', { from: was, to: info.version }) : t('Version {version}', { version: info.version })} · ${formatBytes(file.size)}`;
  };
  // What a screen reader is told as it happens. (What is there as the window opens is read with its title.)
  const news = { checking: t('The server is checking it…'), wrong: error, ready: problem || (saved ? t('Saved') : state), working: admin ? t('Installing…') : t('Sending…'), installed: sentences(`${title}.`, problem || about()), asked: sentences(`${title}.`, about()) }[phase];

  const closeButton = !asked && (
    <Button key="close" onClick={close} disabled={working} ref={done && !(on && hasPage) ? main : undefined}>
      {phase === 'checking' || (phase === 'ready' && (admin || stands?.main) && !saved) || working ? t('Cancel') : t('Close')}
    </Button>
  );
  const beside = admin || !!stands?.main || !!stands?.back; // (not what the window is for)
  const saveButton = info && !done && (
    <Button key="save" variant={beside ? 'outlined' : 'contained'} onClick={save} disabled={working} sx={beside ? { borderColor: 'action.disabled' } : undefined}>
      <OneOf
        second={justSaved}
        words={[
          <>
            <DownloadRounded />
            {t('Save zip')}
          </>,
          <>
            <CheckRounded className={justSaved ? 'anim-pop-in' : undefined} />
            {t('Saved')}
          </>,
        ]}
      />
    </Button>
  );
  // While it installs or is sent the button keeps the focus, and does nothing.
  const mainButton = () => {
    if (asked) {
      return (
        <Button key="done" className="main" ref={main} variant="contained" onClick={close}>
          {t('Done')}
        </Button>
      );
    }
    if (done) {
      return (
        on &&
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
      );
    }
    if (phase === 'wrong') {
      return (
        cause?.code !== 'bad_package' && (
          <Button key="again" className="main" variant="contained" onClick={reload}>
            {t('Try again')}
          </Button>
        )
      );
    }
    if (info && admin) {
      return (
        <Button key="install" className="main" variant="contained" onClick={install} aria-disabled={working} startIcon={working ? <CircularProgress size={20} color="inherit" /> : <InstallMobileOutlined />}>
          {question ? question[2] : info.installed ? t('Update') : t('Install')}
        </Button>
      );
    }
    return (
      stands?.main && (
        <Button key="ask" className="main" ref={main} variant="contained" onClick={send} aria-disabled={working}>
          <OneOf
            second={working}
            words={[
              <>
                <SendOutlined />
                {stands.main}
              </>,
              <>
                <CircularProgress size={20} color="inherit" />
                {t('Sending…')}
              </>,
            ]}
          />
        </Button>
      )
    );
  };

  return (
    <Dialog
      open={open && (phase !== 'checking' || slow)}
      onClose={leave}
      fullWidth
      sx={aboveKeyboard}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-about ${id}-state${stands?.text ? ` ${id}-stands` : ''}`}
      aria-busy={working || phase === 'checking'}
      slotProps={{ paper: { sx: { maxWidth: 'max(480px, 30rem)', m: { xs: 3, sm: 4 }, width: { xs: 'calc(100% - 48px)', sm: 'calc(100% - 64px)' }, maxHeight: { xs: 'calc(100% - 48px)', sm: 'calc(100% - 64px)' } }, 'data-testid': 'package-offer' } }}
    >
      <Morph on={`${phase} ${problem} ${!!info?.asked}`} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {/* (It fades out where it goes on below: what else a module asks for mustn't be missed.) */}
        <DialogContent sx={{ p: 3, scrollPaddingBottom: '72px', maskImage: 'linear-gradient(#000 calc(100% - 24px), transparent)' }}>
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
              {admin && (
                <Button size="small" startIcon={<PlayArrowRounded />} onClick={() => setTrying(true)} disabled={working} sx={{ mt: 0.5, mb: -1, ml: -0.5, px: 1.5, minHeight: 44 }}>
                  {t('Try it')}
                </Button>
              )}
              {stands?.text && <Standing id={`${id}-stands`} stands={stands} busy={working} onTakeBack={takeBack} />}
              <About info={info}>{stands?.main && <WhatFor value={words} onChange={setWords} readOnly={working} onSend={send} />}</About>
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
          {phone ? [mainButton(), closeButton, saveButton] : [closeButton, saveButton, mainButton()]}
        </DialogActions>
      </Morph>
      <Box role="status" sx={hiddenSx}>
        {news}
      </Box>
      {info && admin && <TryModule open={trying} file={file} name={info.name} version={info.version} onClose={() => setTrying(false)} />}
    </Dialog>
  );
}

/** One of two things that a button says, in the same place, so that it stays as wide as it is. */
const OneOf = ({ words, second }) => (
  <Box component="span" sx={{ display: 'grid', justifyItems: 'center', whiteSpace: 'nowrap', '& > *': { gridArea: '1 / 1', display: 'flex', alignItems: 'center', gap: 1, ml: -0.5 }, '& svg': { fontSize: 20 } }}>
    {words.map((word, i) => (
      <span key={i} style={{ visibility: !!second === !!i ? 'visible' : 'hidden' }}>
        {word}
      </span>
    ))}
  </Box>
);
