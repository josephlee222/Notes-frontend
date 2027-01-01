// The sheet for what goes on with an AI app: first the request, then the answer with what came of it, and beside that the module as it runs (on a phone over all of it).
import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, OutlinedInput } from '@mui/material';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import { copyText, isEnter, reduced, snack, t } from 'notes-kit/react';
import { Sheet, useWide } from '../ui/controls.jsx';
import { State } from './State.jsx';
import { Steps } from './Steps.jsx';
import { Told } from './Told.jsx';
import { useAnswer, useFetched, useTalk } from './useAnswer.js';

const Look = lazy(() => import('./Look.jsx'));
const fetchRequests = () => import('./requests.js');
const isDone = (e) => isEnter(e) && (e.ctrlKey || e.metaKey);
const LOW = '@media (max-height: 520px)'; // with the keyboard open
/** On a phone messages stand over the buttons, which are what one needs next. A ref for those. */
const underMessages = (box) => {
  const { style } = document.documentElement;
  const before = style.getPropertyValue('--fab');
  const watch = new ResizeObserver(() => style.setProperty('--fab', `${box.parentElement.offsetHeight}px`));
  watch.observe(box);
  return () => (watch.disconnect(), style.setProperty('--fab', before));
};

/**
 *   talk        talkOf() of talk.js
 *   title       of the first step; children: what one fills in there; first: what that step is called in the list of steps
 *   canAsk      whether there is enough for a request; requestOf(requests, state): { text, sent, isLong } out of requests.js
 *   base, known   the project that is changed, and what isn't right in it
 *   shows(answer)   what came of it; canTake(answer), take(answer), takes: the button that ends it all. take() may be waited for
 */
export function TalkSheet({ open, close, talk, title, first, children, canAsk, requestOf, base = null, known = null, shows, canTake = () => true, take, takes }) {
  const wide = useWide();
  const state = useTalk(talk);
  const requests = useFetched(fetchRequests);
  const reading = useAnswer(talk, { base, known });
  const [trying, setTrying] = useState(false);
  const [busy, setBusy] = useState(false);
  const top = useRef(null);
  const field = useRef(null);
  const { answer } = reading;
  const project = state.step === 'answer' ? answer?.project : null;
  const view = trying && project && !wide ? 'try' : state.step;
  const isReady = !!project && !reading.busy && !busy && canTake(answer);
  useLayoutEffect(() => {
    top.current?.scrollIntoView({ block: 'start' });
    if (document.activeElement === document.body) top.current?.focus({ preventScroll: true }); // (what was pressed is gone)
  }, [view]);
  const name = { ask: title, answer: t('The answer'), try: t('Try it') }[view];

  function copy(text, said, then) {
    if (!copyText(text)) return void snack(t("This couldn't be copied. Try again."));
    then();
    return void snack(said);
  }
  function copyRequest() {
    if (!canAsk) return;
    if (requests.failed) {
      requests.again();
      snack(t("Couldn't load this. Try again."));
    }
    if (!requests.value) return;
    const { text, sent, isLong } = requestOf(requests.value, state);
    copy(text, isLong ? t('Copied. Too long for some AI apps.') : t('Copied'), () => talk.asked(sent));
  }
  async function end() {
    if (!isReady) return;
    setBusy(true);
    await take(answer);
    setBusy(false);
  }
  function goOn() {
    talk.goOn(answer.all);
    (wide ? field : top).current?.focus({ preventScroll: true }); // (the button rests while it is read. On a phone the keyboard stays down)
  }
  const clear = () => snack(t('Cleared'), { undo: talk.end() });
  const steps = [first, t('Paste it into an AI app, such as Claude.'), t('Paste the whole answer here.')];
  const again = project && (answer.rest ? { name: t('Ask for the rest'), text: answer.rest } : answer.wrong ? { name: t('Copy what is wrong'), text: answer.wrong } : null);

  const look = (wide || view === 'try') && project && <Suspense fallback={null}><Look key={project.name} project={project} /></Suspense>; // (of another one the last good one is no help)

  const buttons = {
    ask: [
      wide && <Button key="cancel" color="inherit" onClick={() => close()}>{t('Cancel')}</Button>,
      <Button key="have" variant={wide ? 'outlined' : 'text'} onClick={() => talk.set({ step: 'answer' })}>{t('I have the answer')}</Button>,
      <Button key="copy" variant="contained" startIcon={<ContentCopyOutlined />} disabled={!canAsk} loading={canAsk && !requests.value && !requests.failed} onClick={copyRequest}>{t('Copy the request')}</Button>,
    ],
    answer: [
      wide && <Button key="back" color="inherit" onClick={() => talk.set({ step: 'ask' })}>{t('Back')}</Button>,
      again && <Button key="again" variant="outlined" startIcon={<ContentCopyOutlined />} disabled={reading.busy} onClick={() => copy(again.text, t('Copied. Paste it into the same chat.'), goOn)}>{again.name}</Button>,
      <Button key="take" variant="contained" disabled={!isReady} loading={busy} onClick={end}>{takes}</Button>,
    ],
    try: [<Button key="take" variant="contained" disabled={!isReady} loading={busy} onClick={end}>{takes}</Button>],
  }[view].filter(Boolean);
  const isBegun = state.step === 'answer' || !!state.wish.trim() || !!state.text.trim();

  return (
    <Sheet
      tall
      open={open}
      onClose={() => close()}
      width={620}
      title={name}
      back={wide || view === 'ask' ? undefined : () => (view === 'try' ? setTrying(false) : talk.set({ step: 'ask' }))}
      head={isBegun && view !== 'try' && <Button size="small" color="inherit" onClick={clear}>{t('Clear')}</Button>}
      side={wide && look}
      flush={view === 'try'}
      actions={
        wide ? buttons : <Box ref={underMessages} sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1, '& > button': { minHeight: 48 }, [LOW]: { flexDirection: 'row-reverse', '& > button': { minHeight: 40, flex: '0 1 auto' } } }}>{buttons.toReversed()}</Box>
      }
    >
      <Box ref={top} key={view} role="group" aria-label={name} tabIndex={-1} sx={{ outline: 'none', height: view === 'try' ? 1 : undefined, animation: reduced() ? 'none' : 'comes 150ms linear', '@keyframes comes': { from: { opacity: 0 } } }}>
        {view === 'ask' && (
          <Box onKeyDown={(e) => isDone(e) && (e.preventDefault(), copyRequest())}>
            {children}
            <Steps steps={steps} sx={{ mt: 2.5 }} />
          </Box>
        )}
        {view === 'answer' && (
          <>
            <OutlinedInput
              fullWidth
              multiline
              autoFocus={wide && !answer}
              minRows={answer ? (wide ? 4 : 2) : wide ? 9 : 6}
              maxRows={answer ? (wide ? 4 : 2) : 9}
              inputRef={field}
              value={state.text}
              onChange={(e) => talk.set({ text: e.target.value })}
              onKeyDown={(e) => isDone(e) && (e.preventDefault(), end())}
              placeholder={t('Paste it here')}
              slotProps={{ input: { 'aria-label': t('The answer'), spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' } }}
              sx={{ borderRadius: '12px', fontFamily: 'var(--mono)', fontSize: { xs: '1rem', sm: '0.8125rem' }, lineHeight: 1.5, bgcolor: 'background.default', '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' } }}
            />
            {state.text.trim() || answer || reading.failed ? <State of={reading} isChange={!!base} /> : <Steps steps={steps.slice(1)} sx={{ mt: 2 }} />}
            {project && (
              <>
                {shows(answer)}
                {!wide && <Button fullWidth variant="outlined" startIcon={<PlayArrowOutlined />} onClick={() => setTrying(true)} sx={{ mt: 2, minHeight: 48 }}>{t('Try it')}</Button>}
                <Told told={answer.told} />
              </>
            )}
          </>
        )}
        {view === 'try' && look}
      </Box>
    </Sheet>
  );
}
