import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, Divider, Menu, MenuItem, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import AlarmOnOutlined from '@mui/icons-material/AlarmOnOutlined';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import Check from '@mui/icons-material/Check';
import { getAppearance } from '../../appearance';
import { DateText } from '../../components/DueChip';
import { atEnd } from '../../components/edges';
import { useContained } from '../../components/pane';
import { useShell } from '../../components/shell';
import { composing } from '../../composition';
import { familiesOf } from '../../fonts/list';
import { language, t, tn } from '../../i18n';
import { lazyDialog } from '../../lazyDialog';
import { useTransitionHold } from '../../motion';
import { focusPage } from '../../motion/focus';
import { alike } from '../../palette';
import { finishReminder, isOccurrence, onFinished, snoozeReminder } from '../../reminderActions';
import { quickTimes } from '../../reminderTimes';
import { useToday } from '../../useLatest';
import { BarMotion, goOut, writesInSight } from './barMotion';
import { clock, nextText, rangText, ringAt, snoozedText, wentOnFrom } from './ring';

const ReminderDialog = lazyDialog(() => import('../../components/ReminderDialog'));
ReminderDialog.preload().catch(() => {});
// Its letters are here before it is: in others it may take a line more at first, and the text of the note would jump.
document.fonts.load(`500 16px ${familiesOf(getAppearance().font, language())}`).catch(() => {});

const MINUTE = 60e3;
const PAUSE = 1500; // someone is typing until they haven't for this long
// On a note of the accent's own colour nothing else shows where the box ends.
const edge = (paper) => ({ palette: { primaryContainer: box } }) => paper.startsWith('#') && alike(box.main, paper) && `inset 0 0 0 1px ${alpha(box.contrastText, 0.3)}`;
const BUTTON = { px: { xs: 1, sm: 2 }, '& .MuiButton-icon': { display: { xs: 'none', sm: 'inherit' } } }; // (words are enough on a phone)

/**
 * Which ring of the note's reminder is still to be dealt with: its time in milliseconds, null for none, and undefined while
 * that isn't known yet. A reminder that doesn't repeat waits from its time on. One that repeats goes on to its next time by
 * itself: of that the page only knows when it was open then, or when a notification brought it up (rang, see useRang).
 */
function useRing(note, rang, setRang) {
  const next = Date.parse(note.reminder_at);
  const [now, setNow] = useState(() => Date.now());
  const [opened] = useState(now);
  useEffect(() => {
    let id;
    const look = () => {
      const wait = next - Date.now();
      if (wait > 0) id = setTimeout(look, Math.min(wait + 20, MINUTE)); // (a device that sleeps holds timers up)
      else setNow(Date.now());
    };
    if (next) look();
    return () => clearTimeout(id);
  }, [next]);

  const before = useRef(note);
  useLayoutEffect(() => {
    const at = wentOnFrom(before.current, note, Date.now());
    before.current = note;
    if (at) setRang((r) => (r.at >= at ? r : { at }));
  }, [note, setRang]);
  // Done on its notification.
  useEffect(() => onFinished((id, at) => id === note.id && setRang((r) => (r.at > at ? r : { at, done: true }))), [note.id, setRang]);

  const at = ringAt(note, rang, now, opened);
  const [ring, setRing] = useState(undefined);
  useLayoutEffect(() => {
    let on = true;
    const tell = (is) => on && setRing(is ? at : null);
    Promise.resolve(at && isOccurrence(note, at)).then(tell, () => tell(false));
    return () => {
      on = false;
    };
  }, [note, at]);
  return ring;
}

/**
 * The bar above the text of a note whose reminder has rung: Done, or Snooze. (Both are the person's own, also on a note they
 * can only read.) It comes by itself when the time comes while the note is open: once nobody is typing, and without moving
 * the text more than it has to. Then it stays at the top of the screen, as nobody would see it further up.
 * rang, setRang: see useRang. latest: the ref of useNoteDoc, which knows when something was typed. paper: the page's colour.
 */
export default function ReminderBar({ note, rang, setRang, latest, paper }) {
  const { toast } = useShell();
  const contained = useContained();
  const ring = useRing(note, rang, setRang);
  const today = useToday();
  const [bar, setBar] = useState(undefined); // { at, late }: the one that shows; null: none; undefined: not known yet
  const [menu, setMenu] = useState({}); // { el, times }: the button it is open at, and what it offers
  const [picking, setPicking] = useState(false);
  const box = useRef(null);
  useTransitionHold(ring === undefined);

  if (ring === null && bar === undefined) setBar(null);
  useEffect(() => {
    if (ring === undefined || ring === (bar ? bar.at : bar)) return undefined;
    if (!ring) {
      return goOut(box.current, () => {
        if (box.current.contains(document.activeElement)) focusPage(); // pressed with the keyboard
        setBar(null);
      });
    }
    let id;
    const show = () => {
      const typing = bar === null && Math.max(latest.current.typedAt + PAUSE - Date.now() || 0, composing() ? PAUSE : 0);
      if (typing > 0) id = setTimeout(show, typing);
      else setBar({ at: ring, late: bar === null || !!bar?.late });
    };
    show();
    return () => clearTimeout(id);
  }, [ring, bar, latest]);

  const dealWith = async (what, say) => {
    setRang({ at: bar.at, done: true });
    const { count, undo } = await what;
    if (!count) return;
    const back = () => {
      setRang({ at: bar.at });
      undo();
    };
    toast(say, { label: t('Undo'), onClick: back });
  };
  const done = () => dealWith(finishReminder(note, bar.at), tn(1, 'Reminder cleared', '{n} reminders cleared'));
  // Where the focus is now it comes back to, and browsers scroll there: to a text that is being written in, but not from the
  // top of a page that has the focus itself, or away to a line further down.
  const openMenu = (button) => {
    if (!writesInSight(box.current)) button.focus({ preventScroll: true });
    setMenu({ el: button, times: quickTimes() });
  };
  const closeMenu = () => setMenu((m) => ({ ...m, el: null })); // (its lines stay while it goes)
  const snooze = (until) => {
    closeMenu();
    setPicking(false);
    dealWith(snoozeReminder(note, until, bar.at), snoozedText(until));
  };
  const next = bar && nextText(note, bar.at);
  const sticks = {
    position: 'sticky',
    top: contained ? '8px' : 'calc(env(safe-area-inset-top) + 64px)',
    zIndex: 3,
    '&::before': { content: '""', position: 'absolute', zIndex: -1, inset: '-8px 0 0', bgcolor: paper, maskImage: 'linear-gradient(#000 calc(100% - 12px), transparent)' }, // no text shows above it, and it fades below
  };

  return (
    <>
      <Box ref={box} role="status" data-over-text sx={{ pointerEvents: 'none', ...(bar?.late && sticks) }}>
        {bar && (
          <Box sx={{ pb: 1.5 }}>
            <Box
              role="region"
              aria-label={t('Reminder')}
              onMouseDown={(e) => e.preventDefault()} // the caret stays where it is, and a phone's keyboard open
              sx={{ pointerEvents: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: { xs: 1, sm: 1.5 }, pl: 2, pr: 1, py: 1, borderRadius: '16px', bgcolor: 'primaryContainer.main', color: 'primaryContainer.contrastText', boxShadow: edge(paper), '@media (forced-colors: active)': { outline: '1px solid' } }}
            >
              <AlarmOnOutlined />
              <Box sx={{ flex: '1 1 150px', minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 500, textWrap: 'balance' }}>
                  <DateText long text={rangText(bar.at, today)} />
                </Typography>
                {next && (
                  <Typography variant="caption" sx={{ display: 'block' }}>
                    <DateText long text={next} />
                  </Typography>
                )}
              </Box>
              <Box sx={{ display: 'flex', ml: 'auto' }}>
                <Button color="inherit" sx={BUTTON} endIcon={<ArrowDropDown />} aria-haspopup="menu" aria-expanded={!!menu.el} onClick={(e) => openMenu(e.currentTarget)}>
                  {t('Snooze')}
                </Button>
                <Button color="inherit" sx={BUTTON} startIcon={<Check />} onClick={done}>
                  {t('Done')}
                </Button>
              </Box>
            </Box>
            <Menu {...atEnd} anchorEl={menu.el} open={!!menu.el} onClose={closeMenu}>
              {menu.times?.map((q) => (
                <MenuItem key={q.key} onClick={() => snooze(q.at)}>
                  {q.label}
                  <Typography variant="body2" color="textSecondary" sx={{ ml: 'auto', pl: 4 }}>
                    {clock(q.at)}
                  </Typography>
                </MenuItem>
              ))}
              <Divider />
              <MenuItem
                onClick={() => {
                  closeMenu();
                  setPicking(true);
                }}
              >
                {t('Custom time…')}
              </MenuItem>
            </Menu>
          </Box>
        )}
      </Box>
      <BarMotion box={box} on={!!bar} sticks={bar?.late} chip={note.reminder_at} />
      <ReminderDialog mode="snooze" open={picking} note={note} onClose={() => setPicking(false)} onSave={(r) => snooze(new Date(r.reminder_at))} />
    </>
  );
}
