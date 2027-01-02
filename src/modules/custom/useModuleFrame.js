import { createElement, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import { ApiError, MODULES_STALE } from '../../api';
import { useAuth } from '../../AuthContext';
import { useShell } from '../../components/shell';
import { MAX_UPLOAD_MB } from '../../config';
import { t } from '../../i18n';
import { lazyDialog } from '../../lazyDialog';
import { useMotionNav } from '../../motion';
import { savePicture } from '../../saveFile';
import { shrinkPhoto } from '../../uploads/shrink';
import { useLatest } from '../../useLatest';
import { connectModule, isWrite, themeTokens } from './bridge';
import { sendInTurn } from './pictures';
import { ServerContext } from './server';

const PermissionQuestion = lazyDialog(() => import('../PermissionQuestion'));

// Show a spinner only if the module is slow to start, so a quick one just fades in.
export const SPINNER_DELAY = 400;
// A module that never says hello (no SDK) is shown once its page has loaded and this much time passed.
const HELLO_WAIT = 1500;
// Nothing at all after this long: offer to try again.
export const GIVE_UP = 15000;

/**
 * One module frame and its connection to the app, for any slot (page, code block, side panel, menu action):
 * loading and giving up, theme and context changes, and calls to the server. The component decides how the
 * frame looks; it renders the iframe and reads `phase`, and draws `question` beside it: the window in which the module asks for more.
 *
 *   module     { id, info, slot }
 *   context    what the slot shows (see bridge.js); keep it the same object until it changes
 *   ui         the slot's own answers: { resize(height), reveal(top, bottom), close(), leave(), update(code, was), draft(text, whole), bar(what), offer(zip, name), share(item), report(item) }
 *              leave runs before the module takes the person somewhere else, for a slot that lies over the page
 *              bar gets what the module has in the app bar (bar.js) with press(id, value) and focus(), which goes to
 *              the frame; or null when there is no module to show it for
 *   before     async (method, params), run before a server call (save the open note, say)
 *   after      (method, params, result), run after a server call that changed something
 *   font       a list of families, where the slot has another font than the app
 *   needsHello true for slots that only make sense with the SDK (a page without it is shown anyway)
 */
export function useModuleFrame({ module, context, ui, before, after, font, needsHello = false }) {
  const { id, info, slot } = module;
  const theme = useTheme();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const nav = useNavigate();
  const motionNav = useMotionNav();
  const { toast } = useShell();
  const { user } = useAuth();
  const server = useContext(ServerContext);
  const frame = useRef(null);
  const bridge = useRef(null);
  const onLoad = useRef(null);
  // 'loading' -> 'ready' (hello, or loaded without the SDK) | 'failed'
  const [phase, setPhase] = useState('loading');
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [question, setQuestion] = useState(null); // what it asked for last (permissions.ask): { n, open, names, done, answer }
  const tokens = useMemo(() => themeTokens(theme, reduced, font), [theme, reduced, font]);
  const latest = useLatest({ user, server, slot, tokens, granted: info.granted, optional: info.optional, context, ui, before, after, toast, nav, motionNav });

  useEffect(() => {
    const now = latest.current;
    // An admin removed the module while it was open here: the app follows, as when it was turned off (api.js).
    const removed = (e) => {
      if (e.code === 'no_module') window.dispatchEvent(new Event(MODULES_STALE));
      throw e;
    };
    const el = frame.current;
    const { server: its } = now;
    let bar = null;
    let page = 0; // goes up when another page says hello in the same frame: a module may reload itself, or have several
    let pageBefore = 0; // the same, when the frame loaded last
    let finds = 0; // goes up when the module asks for the search
    // (While Firefox handles a key press it doesn't move the focus into a frame: then right after it.)
    const focus = () => {
      el.focus({ preventScroll: true });
      if (document.activeElement !== el) setTimeout(() => el.focus({ preventScroll: true }));
    };
    // (A window can't tell that the focus came from a frame, so it doesn't give it back.)
    const givesBack = (open) => async (...what) => {
      const here = document.activeElement === el;
      const answer = await open(...what);
      if (here) focus();
      return answer;
    };
    /** A window of the slot's: offer, share or report. */
    const opens = (name) => now.ui?.[name] && { [name]: givesBack((...what) => latest.current.ui[name](...what)) };
    const ask = givesBack((names) => new Promise((done) => setQuestion((last) => ({ n: (last?.n || 0) + 1, open: true, names, done }))));
    const showBar = (what) => {
      bar = what;
      latest.current.ui.bar({ ...what, page, find: finds, press: (n, value) => b.press(what.rev, n, value), focus });
    };
    const noBar = () => {
      finds = 0;
      if (bar) latest.current.ui.bar((bar = null));
    };
    // (As long as the message is there. A press on it goes on at once, while the browser still counts it.)
    const pressAgain = () =>
      new Promise((resolve) => {
        latest.current.toast(t('Image ready'), { label: t('Save'), onClick: () => resolve(true) });
        setTimeout(resolve, 10_000);
      });
    const b = connectModule({
      frame: el,
      module: { id, name: info.name, version: info.version },
      slot: now.slot,
      context: now.context,
      theme: now.tokens,
      granted: now.granted,
      optional: now.optional,
      features: (now.user?.modules || []).filter((m) => m.enabled && !m.custom).map((m) => m.id),
      call: async (method, params) => {
        await latest.current.before?.(method, params);
        const answer = await its.call(id, method, params).catch(removed);
        if (isWrite(method)) {
          // The change is on the server: bring it to this device's notes too.
          if (latest.current.after) latest.current.after(method, params, answer?.result);
          else its.scheduleSync(200);
        }
        return answer;
      },
      // (A big photo is made smaller first, as in a note.)
      upload: (file) =>
        sendInTurn(async () => {
          const small = await shrinkPhoto(file);
          if (small.size > MAX_UPLOAD_MB * 1024 * 1024) throw new ApiError(t('Maximum file size: {size} MB', { size: MAX_UPLOAD_MB }), 413, { code: 'too_big' });
          return its.upload(id, small).catch(removed);
        }),
      ui: {
        toast: (m) => latest.current.toast(m),
        openNote: (noteId) => {
          latest.current.ui?.leave?.();
          if (its.openNote) its.openNote(noteId);
          else latest.current.motionNav.openNote(noteId, { search: window.location.search });
        },
        navigate: (to) => {
          const { leave } = latest.current.ui || {};
          leave?.();
          if (its.navigate) its.navigate(to);
          else if (leave) latest.current.motionNav.go(to, 'forward');
          else latest.current.nav(to);
        },
        saveFile: (blob, name) => savePicture(blob, name, pressAgain),
        ask,
        ...(now.ui?.resize ? { resize: (h) => latest.current.ui.resize(h) } : {}),
        ...(now.ui?.reveal ? { reveal: (top, bottom) => latest.current.ui.reveal(top, bottom) } : {}),
        ...(now.ui?.close ? { close: () => latest.current.ui.close() } : {}),
        ...opens('offer'),
        ...opens('share'),
        ...opens('report'),
        ...(now.ui?.bar ? { bar: showBar, barSearch: () => bar && (finds++, showBar(bar)) } : {}),
        // (Whether the block can be changed may change while the frame runs.)
        get update() {
          return latest.current.ui?.update;
        },
        draft: (text, whole) => latest.current.ui?.draft?.(text, whole),
      },
      onHello: () => {
        page++;
        noBar();
        setPhase('ready');
      },
    });
    bridge.current = b;
    // Another page in the frame that has no SDK: what the one before had in the bar means nothing there.
    onLoad.current = () =>
      setTimeout(() => {
        if (page === pageBefore && bridge.current === b) noBar();
        pageBefore = page;
      }, HELLO_WAIT);
    return () => {
      b.dispose();
      bridge.current = null;
      setQuestion((q) => q && { ...q, open: false });
      if (bar) now.ui.bar(null);
    };
    // (base: another package may have the same version.)
  }, [id, info.name, info.version, info.base, slot.entry, attempt, latest]);

  // Changes after the first message; the first values went with hello.
  const seen = useRef({ tokens, context });
  useEffect(() => {
    if (seen.current.tokens !== tokens) bridge.current?.theme(tokens);
    if (seen.current.context !== context) bridge.current?.context(context);
    seen.current = { tokens, context };
  }, [tokens, context]);
  useEffect(() => bridge.current?.granted(info.granted), [info.granted]);
  // (After that, so the module may use what it hears of.)
  useEffect(() => {
    if (question && !question.open) question.done(!!question.answer);
  }, [question]);

  // A module with the events permission hears about note changes while it is open.
  const hears = phase === 'ready' && !!info.granted?.includes('events');
  useEffect(() => (hears ? server.watch((changes) => bridge.current?.changed(changes)) : undefined), [hears, server]);

  useEffect(() => {
    if (phase !== 'loading') return undefined;
    const spin = setTimeout(() => setSlow(true), SPINNER_DELAY);
    const fail = setTimeout(() => setPhase('failed'), GIVE_UP);
    return () => (clearTimeout(spin), clearTimeout(fail));
  }, [phase, attempt]);
  // Loaded but silent (a module without the SDK): show it anyway after a moment.
  useEffect(() => {
    if (!loaded || needsHello || phase !== 'loading') return undefined;
    const t = setTimeout(() => setPhase('ready'), HELLO_WAIT);
    return () => clearTimeout(t);
  }, [loaded, phase, needsHello]);

  const retry = () => {
    setPhase('loading');
    setLoaded(false);
    setSlow(false);
    setAttempt((a) => a + 1);
  };
  return {
    phase,
    slow,
    retry,
    question: question && createElement(PermissionQuestion, { key: question.n, open: question.open, id, info, names: question.names, onClose: (answer) => setQuestion({ ...question, open: false, answer }) }),
    // Give these to the iframe on their own: <iframe key={frameKey} ref={frameRef} {...frameProps} />.
    frameKey: attempt,
    frameRef: frame,
    frameProps: {
      title: slot.title || info.name,
      src: info.base + slot.entry,
      // No allow-same-origin: the page gets an origin of its own ("null"), so modules can't share storage.
      sandbox: 'allow-scripts allow-forms',
      allow: '',
      referrerPolicy: 'no-referrer',
      onLoad: () => {
        setLoaded(true);
        onLoad.current?.();
      },
      'data-testid': 'module-frame',
      'data-slot': slot.type,
      'data-ready': phase === 'ready' ? '1' : '0',
      style: { border: 0, display: 'block', colorScheme: theme.palette.mode },
    },
  };
}
