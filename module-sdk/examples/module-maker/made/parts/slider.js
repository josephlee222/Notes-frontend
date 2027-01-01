// A slider: a number, picked by pulling. Like all that is filled in, it shows the data it belongs to, or keeps the number itself.
import { el, num, t as own } from 'notes-kit';
import { keeper, numberOf, say } from './tools.js';

export const slider = {
  make(p) {
    const keep = keeper(p, 0);
    const name = el('span', { class: 'name' });
    const number = el('output');
    const input = el('input', { type: 'range' });
    const node = el('label', { class: 'field slider' }, el('span', { class: 'over' }, name, number), input);
    let finger = null; // one that is down: { x, was }, where it came down and the number until then
    let pulls = false; // the data follows
    let scrolled = false; // it was for scrolling the page, and what the browser still tells of it doesn't count
    // (The texts beside it follow at once, and the code for it hears of it when it is let go.)
    const pull = (quiet) => {
      [pulls, scrolled] = [quiet, false];
      if (!p.design) keep.set(+input.value, { quiet });
      draw();
    };
    // (The browser moves it as soon as a finger comes down on it, also when that goes on to scroll the page. So until it goes sideways, or is let go, that is only shown.)
    input.addEventListener('pointerdown', (e) => {
      finger = e.pointerType === 'mouse' ? null : { x: e.clientX, was: keep.get() };
      [pulls, scrolled] = [false, false];
    });
    input.addEventListener('pointermove', (e) => finger && !pulls && Math.abs(e.clientX - finger.x) > 5 && pull(true));
    input.addEventListener('pointercancel', () => {
      if (!finger) return;
      if (pulls) keep.set(finger.was, { quiet: true });
      [finger, scrolled] = [null, true];
      draw();
    });
    input.addEventListener('input', () => (finger && !pulls ? draw(+input.value) : pull(true)));
    input.addEventListener('change', () => {
      finger = null;
      if (!scrolled) pull(false);
    });
    if (p.design) input.tabIndex = -1;

    function draw(now = numberOf(keep.get(), 0)) {
      const min = numberOf(p.value('min'), 0);
      const max = Math.max(numberOf(p.value('max'), 10), min);
      // (A number outside of these stays what it is until someone pulls. It only shows at the end.)
      Object.assign(input, { min, max, step: +p.props.step || 1, value: now });
      input.style.setProperty('--at', `${max > min ? ((+input.value - min) / (max - min)) * 100 : 0}%`);
      const words = [num(now), p.text('unit')].filter(Boolean).join(' ');
      say(number, words);
      input.setAttribute('aria-valuetext', words);
    }
    return {
      el: node,
      update() {
        const label = p.text('label');
        say(name, label);
        name.hidden = !label;
        number.hidden = p.props.number === false;
        name.parentNode.hidden = name.hidden && number.hidden;
        input.setAttribute('aria-label', label || own('Number')); // (the number beside it would be a part of its name)
        input.disabled = p.locked;
        draw();
      },
      get value() {
        return numberOf(keep.get(), 0);
      },
      set value(value) {
        keep.set(numberOf(value, 0));
      },
      focus: () => input.focus(),
    };
  },
};
