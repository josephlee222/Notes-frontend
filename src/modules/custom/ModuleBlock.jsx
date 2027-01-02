import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Dialog, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import { useAppearance } from '../../appearance';
import { useShell } from '../../components/shell';
import { noteFamilies } from '../../fonts/list';
import { useOnline } from '../../hooks';
import { language, t } from '../../i18n';
import { DUR, EASE, Morph, scrollerOf, transition } from '../../motion';
import { onTyping } from '../../unsaved';
import { useLatest } from '../../useLatest';
import { CustomIcon, missingConsent } from './info';
import { inertSx, joinPool } from './framePool';
import { Consent } from './ModuleView';
import { SPINNER_DELAY, useModuleFrame } from './useModuleFrame';

const MIN_HEIGHT = 24;
const MAX_HEIGHT = 2400;
// For a module that says hello but never says how tall it is.
const DEFAULT_HEIGHT = 320;
const HEIGHT_WAIT = 700;
// Typing in the block's code reaches the module this long after the last key.
const TYPING = 200;
const SMALL = { minWidth: 0, px: 1, py: 0.25, fontSize: '0.75rem', borderRadius: '99px' }; // (a button)

// How tall a block was the last time it was drawn, so the note doesn't move when it is drawn again.
const heights = new Map();
const heightKey = ({ info, slot }, look, font, code) => `${info.base}:${slot.language}:${window.innerWidth}:${look?.size}:${font}:${code}`;
function remember(key, height) {
  heights.delete(key);
  heights.set(key, height);
  if (heights.size > 200) heights.delete(heights.keys().next().value);
}

/**
 * A fenced code block drawn by a custom module (its "codeblock" slot), used by the reading view and the
 * editor. `children` is the block's code as the app shows it; it stays on screen until the module has drawn
 * the block, and whenever the module can't (offline, no permission yet, too many blocks at once, failed).
 *
 *   renderer    { id, info, slot } from codeRenderers()
 *   code        the block's text
 *   open        true to show the code with the drawing under it (editing)
 *   onOpen      called with true or false by the button in the block's corner
 *   labels      [open, close] words for that button
 *   onChange    (code, was) => void where the block can be edited: the module gives it a new text. Throws an error
 *               with code "conflict" when the text isn't `was` any more
 */
export default function ModuleBlock({ renderer, code, open = false, onOpen, labels = [t('Show code'), t('Hide code')], onChange, children, className }) {
  const { id, info, slot } = renderer;
  const online = useOnline();
  const text = useTyped(code, open);
  const ask = missingConsent(info).length > 0;
  const [running, setRunning] = useState(false);
  // (An empty block has nothing to draw, but one that was emptied in its drawing stays, with its way to undo that.)
  const wanted = !ask && (!!text.trim() || running);
  const box = useRef(null);
  const [turn, setTurn] = useState(false); // the pool gave this block a frame
  const [state, setState] = useState({ phase: 'loading', height: null });
  const [round, setRound] = useState(0);
  const [asking, setAsking] = useState(false);

  useEffect(() => (wanted ? joinPool(box.current, setTurn) : undefined), [wanted]);
  // A frame starts only while online; one that runs stays when the connection drops.
  const run = wanted && turn && (online || running);
  if (run !== running) {
    setRunning(run);
    if (!run) setState({ phase: 'loading', height: null });
  }

  // (It is in the note, so it has the note's font.)
  const { look, typography } = useTheme();
  const font = noteFamilies(useAppearance().noteFont, language()) || typography.fontFamily;
  const key = heightKey(renderer, look, font, text);
  const known = heights.get(key) || null;
  const onHeight = useCallback((height) => setState((s) => (s.height === height ? s : { ...s, height })), []);
  const onPhase = useCallback((phase) => setState((s) => (s.phase === phase ? s : { ...s, phase, height: phase === 'ready' ? s.height : null })), []);
  const height = state.height || (state.phase === 'ready' ? known : null);
  const drawn = run && state.phase === 'ready' && !!height;
  useEffect(() => {
    if (drawn && state.height) remember(key, state.height);
  }, [drawn, state.height, key]);
  // Ready but silent about its height: give it the usual one.
  const silent = run && state.phase === 'ready' && !state.height;
  useEffect(() => {
    if (!silent) return undefined;
    const t = setTimeout(() => onHeight(DEFAULT_HEIGHT), HEIGHT_WAIT);
    return () => clearTimeout(t);
  }, [silent, onHeight]);
  const retry = () => {
    setState({ phase: 'loading', height: null });
    setRound((n) => n + 1);
  };

  const showCode = open || !drawn;
  // Waiting for a frame that was here before: keep its room, so the text around it stays put.
  const hold = !open && !drawn && wanted && online && state.phase !== 'failed' ? known : null;

  return (
    <Box
      ref={box}
      className={['module-block', className].filter(Boolean).join(' ')}
      data-module-block={id}
      data-folded={showCode ? '0' : '1'}
      data-state={drawn ? 'drawn' : run ? 'loading' : 'code'}
      sx={{ my: '0.6em', border: 1, borderColor: 'divider', borderRadius: '12px', overflow: 'hidden', '&& .module-code pre': { m: 0, borderRadius: 0 } }}
    >
      <Box contentEditable={false} data-own-events="" sx={{ display: 'flex', alignItems: 'center', gap: 1, height: '2.25rem', pl: 1.5, pr: 0.5, color: 'text.secondary', userSelect: 'none' }}>
        <CustomIcon info={info} fallback={ExtensionOutlined} sx={{ fontSize: '1.125rem' }} />
        <Typography variant="caption" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 500, lineHeight: 1.4 }}>
          {slot.title || info.name}
        </Typography>
        {run && !drawn && state.phase === 'loading' && (
          // Only when the module is slow to start, so a quick one doesn't flash it.
          <CircularProgress
            size={14}
            color="inherit"
            aria-label={t('Loading {name}', { name: info.name })}
            sx={{ mr: 1, '@keyframes blockWait': { from: { opacity: 0 } }, animation: `blockWait ${DUR.short4}ms linear ${SPINNER_DELAY}ms backwards` }}
          />
        )}
        {(drawn || open) && onOpen && (
          <Button size="small" color="inherit" onClick={() => onOpen(!open)} aria-expanded={open} sx={SMALL}>
            {open ? labels[1] : labels[0]}
          </Button>
        )}
      </Box>
      <Morph on={`${showCode}|${drawn ? height : hold}|${open}`} sx={{ position: 'relative', ...(hold ? { height: hold, overflowY: 'auto' } : {}) }}>
        <Box
          className="module-code"
          sx={
            showCode
              ? { opacity: 1, transition: transition('opacity', DUR.short4, EASE.standard) }
              : {
                  // Under the drawing, not hidden: a link from Tasks can still put the caret in the code (which opens
                  // it), and screen readers and copying get the text.
                  position: 'absolute',
                  inset: 0,
                  overflow: 'hidden',
                  opacity: 0,
                  pointerEvents: 'none',
                  transition: transition('opacity', DUR.short3, EASE.linear),
                }
          }
        >
          {children}
        </Box>
        {run && (
          <Box
            contentEditable={false}
            data-morph=""
            sx={{
              height: height || known || DEFAULT_HEIGHT,
              opacity: drawn ? 1 : 0,
              transition: transition('opacity', DUR.medium2, EASE.standard),
              ...(drawn ? { position: 'relative', ...(open ? { boxSizing: 'content-box', borderTop: 1, borderColor: 'divider' } : {}) } : { position: 'absolute', insetInline: 0, top: 0, pointerEvents: 'none' }),
            }}
          >
            <BlockFrame key={`${info.base}:${round}`} renderer={renderer} code={text} font={font} onHeight={onHeight} onPhase={onPhase} onChange={onChange} />
          </Box>
        )}
      </Morph>
      {ask && <Note text={t('{name} can display this block.', { name: info.name })} action={t('Allow')} onAction={() => setAsking(true)} />}
      {run && state.phase === 'failed' && <Note text={t("{name} couldn't display this block.", { name: info.name })} action={t('Try again')} onAction={retry} />}
      {ask && (
        <Dialog open={asking} onClose={() => setAsking(false)} fullWidth maxWidth="xs">
          <Consent id={id} info={info} onCancel={() => setAsking(false)} onDone={() => setAsking(false)} />
        </Dialog>
      )}
    </Box>
  );
}

/** The block's frame, as tall as the module says it needs to be (within limits). */
function BlockFrame({ renderer, code, font, onHeight, onPhase, onChange }) {
  const { language } = renderer.slot;
  const editable = !!onChange && !!renderer.info.granted?.includes('notes.write');
  const context = useMemo(() => ({ code, language, editable }), [code, language, editable]);
  const change = useLatest(editable ? onChange : null);
  const draft = useRef({ text: '' });
  useDraftKept(draft, change);
  useEffect(() => onTyping(() => (draft.current.text && draft.current.whole ? { language, ...draft.current.whole } : null)), [language]);
  const part = useRef(null);
  const ui = useMemo(
    () => ({
      ...(editable ? { update: (next, was) => change.current(next, was) } : {}),
      draft: (text, whole) => (draft.current = { text: text.trim(), whole }),
      resize: (asked) => {
        const height = Math.min(Math.max(asked, MIN_HEIGHT), MAX_HEIGHT);
        onHeight(height);
        return height;
      },
      // (Its page can't scroll the note itself: Safari keeps scrollIntoView() inside a frame of another origin.)
      reveal: (top, bottom) => {
        const { style, parentElement } = part.current;
        const [from, to] = [top, bottom].map((y) => Math.max(0, Math.min(y, parentElement.offsetHeight)));
        // (Where the page itself scrolls, a bar stays at its top.)
        const under = scrollerOf(part.current) === document.scrollingElement ? 'calc(64px + env(safe-area-inset-top))' : 0;
        Object.assign(style, { top: `${from}px`, height: `${to - from}px`, scrollMarginTop: under });
        part.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        Object.assign(style, { top: 0, height: 0 });
      },
    }),
    [onHeight, editable, change],
  );
  const { phase, question, frameKey, frameRef, frameProps } = useModuleFrame({ module: renderer, context, ui, font, needsHello: true });
  useEffect(() => onPhase(phase), [phase, onPhase]);
  return (
    <>
      <Box component="iframe" key={frameKey} ref={frameRef} {...frameProps} sx={{ width: '100%', height: '100%', bgcolor: 'transparent', ...inertSx }} />
      {/* What a page wants to be seen, see reveal(). On phones the note goes on behind the bar below, too. */}
      <Box ref={part} sx={{ position: 'absolute', left: 0, width: '1px', visibility: 'hidden', pointerEvents: 'none', scrollMarginBottom: { xs: 'calc(64px + env(safe-area-inset-bottom))', md: 0 } }} />
      {question}
    </>
  );
}

/** The frame goes with everything in it when the person leaves the note, or someone deletes the block or stops sharing it.
 *  What was being typed there (`draft`, a ref) goes in the note like any other text; where that can't be, it can be copied.
 *  (A layout effect: before a page that closes stores its text.) */
function useDraftKept(draft, change) {
  const toast = useLatest(useShell().toast);
  useLayoutEffect(
    () => () => {
      const { text, whole } = draft.current;
      if (!text || (whole && takes(change.current, whole))) return;
      const copy = () =>
        navigator.clipboard.writeText(text).then(
          () => toast.current(t('Copied')),
          () => toast.current(t("Couldn't copy")),
        );
      const shown = text.length > 200 ? `${text.slice(0, 200)}…` : text;
      toast.current(t("Couldn't save your text: {text}", { text: shown }), { label: t('Copy'), onClick: copy, stays: 20000 });
    },
    [draft, change, toast],
  );
}
function takes(change, { code, was }) {
  if (!change) return false;
  try {
    change(code, was);
    return true;
  } catch {
    return false;
  }
}

/** A line under the code: what is in the way of the drawing, and what to do about it. */
function Note({ text, action, onAction }) {
  return (
    <Box contentEditable={false} data-own-events="" sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: 0.5, py: 0.5, borderTop: 1, borderColor: 'divider', userSelect: 'none' }}>
      <Typography variant="caption" color="textSecondary" sx={{ flex: 1, minWidth: 0 }}>
        {text}
      </Typography>
      <Button size="small" onClick={onAction} sx={SMALL}>
        {action}
      </Button>
    </Box>
  );
}

// The code as the module gets it: at once, or while it is being typed, after a short pause.
function useTyped(code, typing) {
  const [text, setText] = useState(code);
  useEffect(() => {
    if (text === code) return undefined;
    const t = setTimeout(() => setText(code), typing ? TYPING : 0);
    return () => clearTimeout(t);
  }, [text, code, typing]);
  return text;
}
