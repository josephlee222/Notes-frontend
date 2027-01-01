// Parts that show something. How a part is made: make(p) builds its element once, and update() makes it right for p.props and the data of now. It is
// called often, so it touches the page only where something is different.
import IMAGE from 'notes-kit/icons/ImageOutlined';
import { dateText, el, icon, num, refill, svg, t as own } from 'notes-kit';
import { addDays, today } from '../functions.js';
import { put, say } from './tools.js';

export const heading = {
  make(p) {
    const node = el('div', { role: 'heading' });
    return {
      el: node,
      update() {
        const { size = 'medium', align = 'start' } = p.props;
        put(node, { className: `part heading ${size}`, style: { 'text-align': align } });
        node.setAttribute('aria-level', { big: 2, medium: 3, small: 4 }[size] || 3);
        say(node, p.text('text'));
      },
    };
  },
};

export const text = {
  make(p) {
    const node = el('p');
    return {
      el: node,
      update() {
        const { look = 'normal', align = 'start' } = p.props;
        put(node, { className: `part text ${look}`, style: { 'text-align': align } });
        say(node, p.text('text'));
      },
    };
  },
};

export const picture = {
  make(p) {
    const node = el('div', { class: 'picture' });
    const image = el('img', { alt: '', draggable: false, decoding: 'async' });
    // (A picture that isn't there, or that isn't allowed: its words instead.)
    image.addEventListener('error', () => draw(true));
    let wrong = '';
    function draw(failed) {
      const from = p.raw('from');
      if (failed) wrong = from;
      const show = !!from && from !== wrong;
      const src = show ? p.file(from) : '';
      if (show && image.getAttribute('src') !== src) image.src = src;
      const words = p.text('words');
      image.alt = words;
      refill(node, `${show} ${words}`, () => (show ? image : p.design || words ? [el('span', { class: 'missing' }, icon(IMAGE), words && el('span', null, words))] : []));
    }
    return {
      el: node,
      update() {
        const { height = 'medium', fit = 'cover' } = p.props;
        put(node, { className: `part picture ${height} ${fit}${p.pressable ? ' pressable' : ''}` });
        draw();
      },
    };
  },
};

const ROUND = 2 * Math.PI * 42;
export const progress = {
  make(p) {
    const node = el('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' });
    const fill = el('i');
    const arc = svg('circle', { cx: 50, cy: 50, r: 42, class: 'done', 'stroke-dasharray': ROUND });
    const label = el('span', { class: 'label' });
    return {
      el: node,
      update() {
        const look = p.props.look === 'ring' ? 'ring' : 'bar';
        refill(node, look, () => (look === 'ring' ? [svg('svg', { viewBox: '0 0 100 100' }, svg('circle', { cx: 50, cy: 50, r: 42 }), arc), label] : [el('span', { class: 'track' }, fill), label]));
        put(node, { className: `part progress ${look}` });
        const most = +p.value('most', 1) || 1;
        const share = Math.min(Math.max((+p.value('value', 0) || 0) / most, 0), 1);
        fill.style.transform = `scaleX(${share})`;
        arc.style.strokeDashoffset = `${ROUND * (1 - share)}`;
        arc.style.opacity = share ? '' : '0'; // (its round end would show)
        const words = p.text('label');
        say(label, words);
        label.hidden = !words;
        node.setAttribute('aria-valuenow', String(Math.round(share * 100)));
        node.setAttribute('aria-label', words || own('Progress'));
      },
    };
  },
};

const number = (v) => (Number.isFinite(+v) ? Math.max(+v, 0) : 0);
const SAMPLE = [4, 6, 5, 7, 3, 6, 5];
export const chart = {
  make(p) {
    const node = el('div', { role: 'img' });
    return {
      el: node,
      update() {
        const { labels = 'none', mark = 'last', height = 'medium', field, nameField } = p.props;
        const most = +p.props.most ? +p.props.most : 7;
        let list = p.value('values', []);
        // (A list that gets its number when the day is over has none for today yet.)
        list = [...(Array.isArray(list) ? list : [list]), ...(labels === 'weekdays' && p.props.now ? [p.value('now', 0)] : [])].slice(-most);
        let values = list.map((v) => number(field && v && typeof v === 'object' ? v[field] : v));
        // (A week has all of its days, also in the first one.)
        if (labels === 'weekdays') values = [...Array.from({ length: most - values.length }, () => 0), ...values];
        // (On the canvas: how it looks once there is something in it.)
        if (p.design && !values.some(Boolean)) values = Array.from({ length: Math.min(values.length || 7, most) }, (_, i) => SAMPLE[i % 7]);
        const names = values.map((_, i) => {
          if (labels === 'weekdays') return dateText(addDays(today(), i - values.length + 1), { weekday: 'narrow' });
          if (labels === 'numbers') return num(i + 1);
          return labels === 'names' && nameField ? String(list[i]?.[nameField] ?? '') : '';
        });
        const top = Math.max(...values, number(p.value('top', 0)), 1e-9);
        const marked = mark === 'last' ? values.length - 1 : mark === 'highest' ? values.indexOf(Math.max(...values)) : -1;
        put(node, { className: `part chart ${height}` });
        node.setAttribute('aria-label', values.map((v, i) => `${names[i]} ${num(v)}`.trim()).join(', '));
        // (Bars that stay, so that they grow.)
        while (node.children.length > values.length) node.lastChild.remove();
        while (node.children.length < values.length) node.append(el('div', { class: 'bar' }, el('span', { class: 'space' }, el('i')), el('small')));
        values.forEach((v, i) => {
          const bar = node.children[i];
          bar.title = [names[i], num(v)].filter(Boolean).join(': ');
          bar.classList.toggle('marked', i === marked);
          bar.classList.toggle('zero', !v);
          bar.querySelector('i').style.height = `${Math.max((v / top) * 100, v ? 4 : 0)}%`;
          say(bar.lastChild, names[i]);
          bar.lastChild.hidden = labels === 'none';
        });
      },
    };
  },
};

export const divider = {
  make: () => ({ el: el('hr', { class: 'divider' }), update() {} }),
};
