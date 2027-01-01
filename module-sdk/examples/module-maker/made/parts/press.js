// Parts to press and to fill in. One that is filled in shows the data it belongs to (props.data) and changes it; without any it keeps what was filled in
// itself, for part('name').value in the code.
import CHECK from 'notes-kit/icons/Check';
import DOWN from 'notes-kit/icons/KeyboardArrowDown';
import MINUS from 'notes-kit/icons/Remove';
import PLUS from 'notes-kit/icons/Add';
import { el, grow, icon, isEnter, refill } from 'notes-kit';
import { t } from '../texts.js';
import { round } from '../functions.js';
import { outline, put, say } from './tools.js';

const LOOKS = { filled: 'primary', tonal: 'tonal', outlined: 'outlined', text: 'text' };

export const button = {
  make(p) {
    const node = el('button', { type: 'button', class: 'button', onclick: (e) => p.press(e) });
    return {
      el: node,
      update() {
        const { look = 'filled', wide, danger } = p.props;
        put(node, { className: `part button ${LOOKS[look] || 'primary'}${wide ? ' wide' : ''}${danger ? ' danger' : ''}` });
        const words = p.text('text');
        const path = outline(p.props.icon);
        refill(node, `${path} ${words}`, () => [path && icon(path), words && el('span', null, words)]);
        node.disabled = p.disabled;
      },
      focus: () => node.focus(),
    };
  },
};

export const iconButton = {
  make(p) {
    const node = el('button', { type: 'button', class: 'button round', onclick: (e) => p.press(e) });
    return {
      el: node,
      update() {
        const { look = 'plain' } = p.props;
        put(node, { className: `part button round ${look === 'plain' ? '' : LOOKS[look]}` });
        refill(node, outline(p.props.icon), () => icon(outline(p.props.icon)));
        node.ariaLabel = node.title = p.text('label');
        node.setAttribute('aria-label', p.text('label'));
        node.disabled = p.disabled;
      },
      focus: () => node.focus(),
    };
  },
};

let made = 0;
/** What all fields have: a name above, a value from the data or of its own, and a line for who can't see where they are. */
function keeper(p, empty) {
  let own;
  return {
    get: () => (p.props.data ? (p.read() ?? empty) : (own ?? p.props.value ?? empty)),
    set(value) {
      if (!p.props.data) own = value;
      p.write(value);
    },
  };
}

export const textField = {
  make(p) {
    const keep = keeper(p, '');
    const name = el('span', { class: 'name' });
    const node = el('label', { class: 'field' }, name);
    let input = null;
    let typed = null; // what was typed last: data that is put right meanwhile doesn't jump into the field
    const fit = () => input.tagName === 'TEXTAREA' && input.dispatchEvent(new Event('fit'));
    function make(lines) {
      const old = input;
      input = lines > 1 ? grow(el('textarea', { rows: lines })) : el('input', { type: 'text', autocomplete: 'off', enterkeyhint: 'done' });
      input.addEventListener('input', () => keep.set((typed = input.value)));
      input.addEventListener('keydown', (e) => lines < 2 && isEnter(e) && !p.design && (e.preventDefault(), p.press(e)));
      if (p.design) input.tabIndex = -1;
      if (old) old.replaceWith(input);
      else node.append(input);
    }
    return {
      el: node,
      update() {
        const lines = Math.min(Math.max(+p.props.lines || 1, 1), 12);
        if (!input || (lines > 1) !== (input.tagName === 'TEXTAREA')) make(lines);
        if (lines > 1) input.rows = lines;
        say(name, p.text('label'));
        name.hidden = !p.text('label');
        const hint = p.text('hint');
        if (input.placeholder !== hint) input.placeholder = hint;
        if (name.hidden) input.setAttribute('aria-label', hint);
        const value = String(keep.get() ?? '');
        if (input.value !== value && !(typed === input.value && document.activeElement === input && value === typed)) {
          input.value = value;
          typed = null;
          fit();
        }
        input.readOnly = p.locked;
      },
      get value() {
        return String(keep.get() ?? '');
      },
      set value(value) {
        keep.set(String(value ?? ''));
      },
      focus: () => input?.focus(), // (there is none before it showed)
    };
  },
};

export const numberField = {
  make(p) {
    const keep = keeper(p, 0);
    const id = `number-${++made}`;
    const name = el('label', { class: 'name', for: id });
    const input = el('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done' });
    const unit = el('span', { class: 'unit' });
    const step = (way) => !p.design && !p.locked && set(round((+keep.get() || 0) + way * (+p.props.step || 1), 6));
    const [less, more] = [[MINUS, 'Decrease', -1], [PLUS, 'Increase', 1]].map(([path, label, way]) => el('button', { type: 'button', class: 'button round', 'aria-label': t(label), title: t(label), onclick: () => step(way) }, icon(path)));
    const node = el('div', { class: 'field number' }, name, el('div', { class: 'stepper' }, less, el('span', { class: 'value' }, input, unit), more));
    // (A limit that is no number is none.)
    const limit = (key, none) => ((v) => (v === '' || v == null || Number.isNaN(+v) ? none : +v))(p.value(key));
    const limits = () => [limit('min', -Infinity), limit('max', Infinity)];
    function set(value) {
      const [low, high] = limits();
      keep.set(Math.min(Math.max(value, low), high));
    }
    const read = () => +input.value.trim().replace(',', '.');
    // The first press into it takes the whole number: what one types then stands there instead. (Beside a 0, 15 would become 150.) The next press puts the cursor somewhere.
    let first = false;
    input.addEventListener('pointerdown', () => (first = !p.design && document.activeElement !== input));
    input.addEventListener('click', () => {
      if (first && input.selectionStart === input.selectionEnd) input.select();
      first = false;
    });
    // (Only when it is done: on the way to 12 there is a 1, which may be too little.)
    input.addEventListener('change', () => {
      if (input.value.trim() && Number.isFinite(read())) set(read());
      input.value = keep.get();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        step(e.key === 'ArrowUp' ? 1 : -1);
        input.value = keep.get();
      } else if (isEnter(e) && !p.design) {
        input.blur();
        p.press(e);
      }
    });
    if (p.design) input.tabIndex = less.tabIndex = more.tabIndex = -1;
    return {
      el: node,
      update() {
        say(name, p.text('label'));
        name.hidden = !p.text('label');
        say(unit, p.text('unit'));
        unit.hidden = !p.text('unit');
        const now = +keep.get() || 0;
        if (document.activeElement !== input && input.value !== String(now)) input.value = String(now);
        const [low, high] = limits();
        less.disabled = p.locked || now <= low;
        more.disabled = p.locked || now >= high;
        input.readOnly = p.locked;
      },
      get value() {
        return +keep.get() || 0;
      },
      set value(value) {
        set(+value || 0);
      },
      focus: () => input.focus(),
    };
  },
};

/** A checkbox and a switch are the same but for their look. */
const onOff = (look) => ({
  make(p) {
    const keep = keeper(p, false);
    const input = el('input', { type: 'checkbox', role: look === 'switch' ? 'switch' : null });
    const words = el('span', { class: 'words' });
    const note = el('small');
    const mark = el('span', { class: `mark ${look}`, 'aria-hidden': 'true' }, look === 'switch' ? el('i') : icon(CHECK));
    const node = el('label', { class: `onoff ${look}` }, look === 'switch' ? [el('span', { class: 'label' }, words, note), input, mark] : [input, mark, el('span', { class: 'label' }, words, note)]);
    input.addEventListener('change', () => {
      if (p.design) input.checked = !input.checked;
      else keep.set(input.checked);
    });
    if (p.design) input.tabIndex = -1;
    return {
      el: node,
      update() {
        say(words, p.text('label'));
        say(note, p.text('note'));
        note.hidden = !p.text('note');
        node.classList.toggle('struck', !!p.props.strike && !!keep.get());
        const on = !!keep.get();
        if (input.checked !== on) input.checked = on;
        input.disabled = p.locked;
      },
      get value() {
        return !!keep.get();
      },
      set value(value) {
        keep.set(!!value);
      },
      focus: () => input.focus(),
    };
  },
});
export const checkbox = onOff('check');
export const toggle = onOff('switch');

export const choice = {
  make(p) {
    const keep = keeper(p, '');
    const id = `choice-${++made}`;
    const name = el('span', { class: 'name', id });
    const room = el('div', { class: 'room' });
    const node = el('div', { class: 'field choice' }, name, room);
    let input = null;
    // (The choices are texts. Data that is a number stays one: '2' + 1 would be 21.)
    const asData = (value) => (typeof keep.get() === 'number' && typeof value === 'string' && value.trim() && Number.isFinite(+value) ? +value : value);
    const pick = (value) => !p.design && !p.locked && keep.set(asData(value));
    /** What there is to pick from, [{ value, label }]: the words of the part, or a list from the data. */
    function options() {
      const from = p.props.from ? p.value('from', []) : p.props.options;
      return (Array.isArray(from) ? from : []).map((o) => (o && typeof o === 'object' ? { value: o.id ?? o.title ?? o.name, label: String(o.title ?? o.name ?? '') } : { value: o, label: p.props.from ? String(o) : p.words(String(o)) }));
    }
    function draw(look, all) {
      if (look === 'menu') {
        input = el('select', { 'aria-labelledby': id, onchange: () => pick(all[input.selectedIndex - 1]?.value) }, el('option', { value: '', hidden: true }, p.words('Choose')), all.map((o, i) => el('option', { value: String(i) }, o.label)));
        if (p.design) input.tabIndex = -1;
        return el('span', { class: 'select' }, input, icon(DOWN));
      }
      input = null;
      return el(
        'div',
        { class: look === 'list' ? 'choices' : 'segments', role: 'radiogroup', 'aria-labelledby': id },
        all.map((o) => el('label', null, el('input', { type: 'radio', name: id, tabindex: p.design ? -1 : null, onchange: () => pick(o.value) }), el('span', { class: 'label' }, o.label))),
      );
    }
    return {
      el: node,
      update() {
        say(name, p.text('label'));
        name.hidden = !p.text('label');
        const look = p.props.look || 'menu';
        const all = options();
        refill(room, `${look} ${JSON.stringify(all)}`, () => draw(look, all));
        const now = all.findIndex((o) => String(o.value) === String(keep.get()));
        if (input) {
          if (input.selectedIndex !== now + 1) input.selectedIndex = now + 1;
          input.disabled = p.locked;
        } else
          room.querySelectorAll('input').forEach((radio, i) => {
            if (radio.checked !== (i === now)) radio.checked = i === now;
            radio.disabled = p.locked;
          });
      },
      get value() {
        return keep.get();
      },
      set value(value) {
        keep.set(asData(value));
      },
      focus: () => (input || room.querySelector('input:checked') || room.querySelector('input'))?.focus(),
    };
  },
};

export const date = {
  make(p) {
    const keep = keeper(p, '');
    const name = el('span', { class: 'name' });
    const input = el('input', { type: 'date' });
    const node = el('label', { class: 'field date' }, name, input);
    input.addEventListener('change', () => !p.design && keep.set(input.value));
    if (p.design) input.tabIndex = -1;
    return {
      el: node,
      update() {
        say(name, p.text('label'));
        name.hidden = !p.text('label');
        const now = /^\d{4}-\d\d-\d\d$/.test(keep.get()) ? keep.get() : '';
        if (input.value !== now && document.activeElement !== input) input.value = now;
        input.readOnly = p.locked;
      },
      get value() {
        return keep.get();
      },
      set value(value) {
        keep.set(value || '');
      },
      focus: () => input.focus(),
    };
  },
};
