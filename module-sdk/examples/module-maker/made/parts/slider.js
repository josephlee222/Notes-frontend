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
