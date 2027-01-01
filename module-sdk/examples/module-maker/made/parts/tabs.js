// Tabs: several pages in one place, of which one shows. Only that one is drawn: what the others hold is in the data.
import { el, enter, icon, place, reduced } from 'notes-kit';
import { gapOf, outline, put, say } from './tools.js';

let made = 0;
const WAYS = { ArrowRight: 1, ArrowLeft: -1 };

export const tab = {
  make(p) {
    const node = el('div', { role: 'tabpanel' });
    return {
      el: node,
      update() {
        put(node, { className: `pane column ${gapOf(p.props)}` });
        p.children(node);
      },
    };
  },
};

export const tabs = {
  make(p) {
    const id = `tabs-${++made}`;
    const line = el('i', { class: 'under', 'aria-hidden': 'true' });
    const bar = el('div', { class: 'tab-bar', role: 'tablist' });
    const room = el('div', { class: 'panes' });
    const node = el('div', null, bar, room);
    const labels = new Map(); // the name of a tab -> its label
    let all = []; // the tabs that have a label now
    let open = ''; // the name of the one that shows
    let own; // the one that was opened here, where no data keeps it
    // (Who may only look at the data can still look at every tab.)
    const isKept = () => !!p.props.data && p.canChange(p.props.data);
    const wanted = () => (p.design ? p.pane : isKept() ? p.read() : (own ?? p.read()));
    const indexOf = (name) => all.findIndex((one) => one.name === name);

    function go(name) {
      if (p.design || name === open || indexOf(name) < 0) return;
      if (!isKept()) own = name;
      if (isKept() || !p.props.data) p.write(name);
      update();
    }
    bar.addEventListener('keydown', (e) => {
      const at = { Home: 0, End: all.length - 1 }[e.key] ?? (WAYS[e.key] && (indexOf(open) + WAYS[e.key] + all.length) % all.length);
      if (at == null || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; // (with Shift they move the card of a board that they are on)
      e.preventDefault();
      bar.classList.add('by-keys'); // (WebKit has no ring for what gets the focus here after a press)
      go(all[at].name);
      labels.get(open)?.focus({ preventScroll: true });
    });
    bar.addEventListener('pointerdown', () => bar.classList.remove('by-keys'));

    function labelFor({ name, props = {} }) {
      let label = labels.get(name);
      if (!label) {
        label = el('button', { type: 'button', role: 'tab', id: `${id}-${name}`, 'data-tab': name, onclick: () => go(name) }, el('span'));
        labels.set(name, label);
        seen.observe(label);
      }
      const path = outline(props.icon);
      if ((label.dataset.icon ?? '') !== path) {
        label.dataset.icon = path;
        label.querySelector('svg')?.remove();
        if (path) label.prepend(icon(path));
      }
      say(label.lastChild, p.words(props.text));
      const isOpen = name === open;
      label.setAttribute('aria-selected', String(isOpen));
      if (isOpen) label.setAttribute('aria-controls', `${id}-pane`);
      else label.removeAttribute('aria-controls');
      label.tabIndex = isOpen && !p.design ? 0 : -1;
      return label;
    }
    /** The line under the open one. moves: it goes there, and is not just drawn where it belongs. */
    function underline(moves) {
      const label = labels.get(open);
      if (!label || !bar.clientWidth) return;
      const at = `translateX(${label.offsetLeft}px) scaleX(${label.offsetWidth / 100})`;
      if (line.style.transform === at) return;
      line.style.transition = moves ? '' : 'none';
      line.style.transform = at;
    }
    /** The open one in the middle, where they don't all fit. */
    function reach(behavior) {
      const label = labels.get(open);
      if (label && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: label.offsetLeft - (bar.clientWidth - label.offsetWidth) / 2, behavior });
    }
    let width = 0;
    const seen = new ResizeObserver(() => {
      underline(false);
      if (bar.clientWidth !== width) reach('instant');
      width = bar.clientWidth;
    });
    seen.observe(bar);

    function update() {
      put(node, { className: `tabset look-${p.props.look || 'line'}` });
      const was = open;
      all = p.parts.filter((one) => p.design || !p.isHidden(one));
      const name = wanted();
      open = (indexOf(name) < 0 ? all[0]?.name : name) ?? '';
      for (const [old, label] of labels)
        if (indexOf(old) < 0) {
          seen.unobserve(label);
          labels.delete(old);
        }
      place(bar, [...all.map(labelFor), line]);
      if (p.design) for (const one of all) labels.get(one.name).toggleAttribute('data-away', p.isHidden(one));
      bar.hidden = !all.length;
      p.children(room, null, all.filter((one) => one.name === open));
      const pane = room.firstElementChild;
      if (pane) Object.assign(pane, { id: `${id}-pane` }).setAttribute('aria-labelledby', `${id}-${open}`);
      if (!was || was === open) return;
      underline(!p.design);
      reach(p.design || reduced() ? 'instant' : 'smooth');
      const [from, to] = [was, open].map((one) => p.parts.findIndex(({ name: other }) => other === one));
      if (pane && !p.design) enter(pane, { way: Math.sign(to - from) });
    }

    return {
      el: node,
      update,
      get value() {
        return open;
      },
      set value(name) {
        go(name);
      },
      focus: () => labels.get(open)?.focus(),
      does: { open: go },
      remove: () => seen.disconnect(),
    };
  },
};
