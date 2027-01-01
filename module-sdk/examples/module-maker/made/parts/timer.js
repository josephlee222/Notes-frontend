// Counts down to nothing, or up. What is kept is a short text, written only when it starts, stands still or ends. So it can be in any data that holds a text, two devices agree on
// the newest, and it doesn't matter whether the page slept, was closed, or how late its timeouts come: what shows is worked out from the clock.
//   ''  not begun      '90'  stands at 90 seconds      '90 2027-01-01T08:00:00.000Z'  goes on from 90 since then      '0'  (down) was over
import AGAIN from 'notes-kit/icons/Replay';
import PAUSE from 'notes-kit/icons/Pause';
import PLAY from 'notes-kit/icons/PlayArrow';
import { animate, button, el, icon, reduced, refill, say as speak, svg, t as own } from 'notes-kit';
import { getReady, ring } from './chime.js';
import { numberOf, put, say } from './tools.js';

/** { begun, runs, from, since }: seconds, and the moment since when it goes on from there. */
export function readTimer(text) {
  const [, from, moment] = /^(\d+(?:\.\d+)?)(?: (\S+))?$/.exec(String(text ?? '').trim()) || [];
  const since = Date.parse(moment);
  return { begun: from != null, runs: !Number.isNaN(since), from: +from || 0, since };
}
const two = (n) => String(n).padStart(2, '0');
/** 4:05, or 1:04:05 from an hour on */
export function clock(seconds) {
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  return hours ? `${hours}:${two(minutes)}:${two(seconds % 60)}` : `${minutes}:${two(seconds % 60)}`;
}

const ROUND = 2 * Math.PI * 45;
const LATE = 60; // a time that was up longer ago than this, in seconds, isn't heard any more
const LONGEST = 2 ** 31 - 1; // a timeout longer than this comes at once
export const timer = {
  make(p) {
    let mine = ''; // what is kept, without data for it
    let tick = 0;
    let gone = false; // whether its screen was left
    const arc = svg('circle', { cx: 50, cy: 50, r: 45, class: 'done', 'stroke-dasharray': ROUND });
    const time = el('b', { role: 'timer' });
    const label = el('small');
    const still = p.design ? { tabindex: -1 } : {};
    const main = el('button', { type: 'button', class: 'button round primary', ...still, onclick: () => (kept().runs ? pause() : start()) });
    const again = button(own('Back to the start'), { icon: AGAIN, round: true, ...still, onclick: () => (reset(), main.focus()) });
    const face = el('div', { class: 'face' }, svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('circle', { cx: 50, cy: 50, r: 45 }), arc), el('div', null, time, label));
    const keys = el('div', { class: 'keys' }, main, again);
    const node = el('div', { role: 'group' }, face, keys);

    const isUp = () => p.props.way === 'up';
    const whole = () => Math.max(Math.round(numberOf(p.value('from'), 5) * 60), 1);
    const kept = () => readTimer(p.design ? '' : p.props.data ? p.read() : mine);
    function seconds({ begun, runs, from, since } = kept()) {
      if (!begun) return isUp() ? 0 : whole();
      const passed = runs ? Math.max((Date.now() - since) / 1000, 0) : 0;
      return isUp() ? from + passed : Math.max(from - passed, 0);
    }
    /** As many as show: a second that isn't over yet still counts when it counts down. */
    const full = (n) => (isUp() ? Math.floor(n + 1e-6) : Math.ceil(n - 1e-6));
    function keep(text) {
      if (!p.props.data) mine = text;
      p.write(text, { quiet: true });
      show();
    }
    const goOn = (from) => keep(`${from} ${new Date().toISOString()}`);

    function start() {
      if (p.design || kept().runs) return;
      if (!isUp() && p.props.sound !== false) getReady();
      const now = seconds();
      goOn(now > 0 || isUp() ? now : whole());
    }
    function pause() {
      const now = seconds();
      // (One that is over ends by itself in a moment.)
      if (kept().runs && (isUp() || now > 0)) keep(String(full(now * 10) / 10));
    }
    const reset = () => !p.design && keep('');
    function end() {
      const now = kept();
      if (!now.runs || isUp() || seconds(now) > 0) return show();
      // (Not for a thing that was deleted meanwhile.)
      if (gone && p.isGone) return document.removeEventListener('visibilitychange', look);
      const late = (Date.now() - now.since) / 1000 - now.from;
      keep('0');
      if (late < LATE && p.props.sound !== false) ring();
      speak([p.text('label'), own('Time is up')].filter(Boolean).join(': '));
      if (!gone) animate(face, [{ transform: 'none' }, { transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 600, iterations: 2 });
      p.happened('done');
    }

    /** Shows how it stands, and looks again when there is another number to show. After its screen was left only when the time is up (and then one that shows goes first). */
    function show() {
      clearTimeout(tick);
      const now = kept();
      const left = seconds(now);
      const isOver = now.runs && !isUp() && left <= 0;
      // (Not at once, as a screen that is being drawn can't become another one. And who can only look at the data doesn't end it.)
      if (isOver && p.canChange(p.props.data)) tick = setTimeout(end);
      else if (now.runs && !isOver) tick = setTimeout(show, gone ? Math.min(left * 1000 + 100, LONGEST) : (isUp() ? 1 - (left % 1) : left % 1 || 1) * 1000 + 5);
      if (gone) return void (!now.runs && document.removeEventListener('visibilitychange', look));

      const words = clock(full(left));
      say(time, words);
      face.style.setProperty('--letters', words.length);
      // (It moves to where it is in a second, so that it gets there in time.)
      const share = isUp() ? 1 : Math.min((now.runs && !reduced() ? Math.max(full(left) - 1, 0) : left) / whole(), 1);
      arc.style.strokeDashoffset = String(ROUND * (1 - share));
      arc.style.opacity = left > 0 || isUp() ? '' : '0';
      node.toggleAttribute('data-runs', now.runs);
      const does = own(now.runs ? 'Pause the timer' : 'Start the timer');
      if (refill(main, does, () => icon(now.runs ? PAUSE : PLAY))) for (const name of ['aria-label', 'title']) main.setAttribute(name, does);
      main.disabled = p.locked;
      again.disabled = p.locked || !now.begun;
    }
    const look = () => document.visibilityState === 'visible' && show();
    if (!p.design) document.addEventListener('visibilitychange', look);

    return {
      el: node,
      update() {
        put(node, { className: `part timer look-${p.props.look || 'ring'}${isUp() ? ' up' : ''}` });
        const words = p.text('label');
        say(label, words);
        label.hidden = !words;
        node.setAttribute('aria-label', words || own('Timer'));
        keys.hidden = p.props.buttons === false;
        show();
      },
      remove() {
        // (With data it goes on: whoever comes back finds it, and the code hears when the time is up.)
        gone = !!p.props.data && !isUp() && kept().runs;
        if (gone) return show();
        clearTimeout(tick);
        document.removeEventListener('visibilitychange', look);
      },
      get value() {
        return full(seconds());
      },
      set value(value) {
        const next = Math.max(numberOf(value, 0), 0);
        if (kept().runs) goOn(next);
        else keep(String(next));
      },
      focus: () => main.focus(),
      does: { start, pause, reset },
    };
  },
};
