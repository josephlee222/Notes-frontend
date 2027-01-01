// Parts to say how much: a slider and stars. Like all that is filled in, they show the data they belong to, or keep the number themselves.
import STAR from 'notes-kit/icons/Star';
import { animate, el, icon, num, refill, t as own } from 'notes-kit';
import { keeper, numberOf, outline, say } from './tools.js';

export const slider = {
  make(p) {
    const keep = keeper(p, 0);
    const name = el('span', { class: 'name' });
    const number = el('output');
    const input = el('input', { type: 'range' });
    const node = el('label', { class: 'field slider' }, el('span', { class: 'over' }, name, number), input);
    // (The texts beside it follow at once, and the code for it hears of it when it is let go.)
    const pull = (quiet) => {
      if (!p.design) keep.set(+input.value, { quiet });
      draw();
    };
    input.addEventListener('input', () => pull(true));
    input.addEventListener('change', () => pull(false));
    if (p.design) input.tabIndex = -1;

    function draw() {
      const now = numberOf(keep.get(), 0);
      const min = numberOf(p.value('min'), 0);
      const max = Math.max(numberOf(p.value('max'), 10), min);
      // (A number outside of these stays what it is until someone pulls. It only shows at the end.)
      for (const [key, value] of Object.entries({ min, max, step: +p.props.step || 1 })) if (input[key] !== String(value)) input[key] = value;
      if (+input.value !== now) input.value = now;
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
        input.setAttribute('aria-label', label); // (the number beside it would be a part of its name)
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

let made = 0;
/** What a key makes of so many stars. */
const KEYS = { ArrowRight: (n) => n + 1, ArrowUp: (n) => n + 1, ArrowLeft: (n) => n - 1, ArrowDown: (n) => n - 1, Home: () => 1, End: (n, all) => all, Delete: () => 0, Backspace: () => 0 };
export const rating = {
  make(p) {
    const keep = keeper(p, 0);
    const id = `rating-${++made}`;
    const name = el('span', { class: 'name' });
    const room = el('div', { class: 'stars' });
    const node = el('div', { class: 'field rating' }, name, room);
    let shown = null; // how many were on
    let all = 5;
    const now = () => Math.min(Math.max(Math.round(numberOf(keep.get(), 0)), 0), all);
    const wordsFor = (n) => own('{n} of {all}', { n: num(n), all: num(all) });

    function pick(n) {
      if (p.design || p.locked) return;
      keep.set(Math.min(Math.max(n, 0), all));
      draw();
    }
    // (A press on the one that is chosen takes all away. What is chosen is still the old one then: the browser tells of the other one after this.)
    room.addEventListener('click', (e) => e.target.matches('input') && +e.target.value === now() && pick(0));
    // (Not as the browser has it: there the first arrow goes past the first star, and none leads back to nothing.)
    room.addEventListener('keydown', (e) => {
      const next = /^\d$/.test(e.key) ? () => +e.key : KEYS[e.key];
      if (!next || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      pick(next(now(), all));
      focus();
    });
    const focus = () => (room.querySelector('input:checked') || room.querySelector('input'))?.focus();
    const star = (i, path) => (p.locked ? el('span', null, icon(path)) : el('label', null, el('input', { type: 'radio', name: id, value: String(i + 1), 'aria-label': wordsFor(i + 1), tabindex: p.design ? -1 : null, onchange: (e) => e.target.checked && pick(i + 1) }), icon(path)));

    function draw() {
      const path = outline(p.props.icon) || STAR;
      all = Math.min(Math.max(Math.round(+p.props.most || 5), 2), 10);
      const isNew = refill(room, `${all} ${path} ${p.locked}`, () => Array.from({ length: all }, (_, i) => star(i, path)));
      if (isNew) {
        room.setAttribute('role', p.locked ? 'img' : 'radiogroup');
        room.style.setProperty('--all', all);
      }
      const on = now();
      room.setAttribute('aria-label', [p.text('label'), p.locked && wordsFor(on)].filter(Boolean).join(': '));
      [...room.children].forEach((one, i) => {
        one.classList.toggle('on', i < on);
        const input = one.querySelector('input');
        if (input && input.checked !== (i + 1 === on)) input.checked = i + 1 === on;
        if (shown != null && shown !== on && i < on && !p.design) animate(one.lastChild, [{ transform: 'scale(0.85)' }, { transform: 'none' }], { duration: 200, delay: i * 30, fill: 'backwards' });
      });
      shown = on;
    }
    return {
      el: node,
      update() {
        say(name, p.text('label'));
        name.hidden = !p.text('label');
        draw();
      },
      get value() {
        return numberOf(keep.get(), 0);
      },
      set value(value) {
        keep.set(numberOf(value, 0));
      },
      focus,
    };
  },
};
