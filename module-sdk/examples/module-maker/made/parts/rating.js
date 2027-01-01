// Stars to say how good something is. (A large part: most modules have none, see more.js.)
import STAR from 'notes-kit/icons/Star';
import { animate, el, icon, num, refill, t as own } from 'notes-kit';
import { keeper, numberOf, outline, say } from './tools.js';

let made = 0;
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
    // (Not as the browser has it: there the first arrow goes past the first star, and none leads back to nothing. With Shift they move the card of a board that it is on.)
    room.addEventListener('keydown', (e) => {
      const [less, more] = [now() - 1, now() + 1];
      const next = /^\d$/.test(e.key) ? +e.key : { ArrowRight: more, ArrowUp: more, ArrowLeft: less, ArrowDown: less, Home: 1, End: all, Delete: 0, Backspace: 0 }[e.key];
      if (next == null || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      pick(next);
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
