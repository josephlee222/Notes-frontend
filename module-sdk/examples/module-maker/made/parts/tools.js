// Small things that the parts share.

/** Change a class or styles only when they are different, and nothing of the page is worked out anew. */
export function put(node, { className, style }) {
  if (className != null) {
    // (What the screen put there itself stays.)
    const old = node.dataset.look;
    if (old !== className) {
      if (old) node.classList.remove(...old.split(' ').filter(Boolean));
      node.classList.add(...className.split(' ').filter(Boolean));
      node.dataset.look = className;
    }
  }
  for (const [name, value] of Object.entries(style || {})) if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
}
/** Change a text only when it is another one: what someone selected in it stays selected. */
export function say(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
/** The outline of an icon: the maker keeps { name, d }, code may give only the outline. */
export const outline = (icon) => (typeof icon === 'string' ? icon : icon?.d) || '';
/** The gap between parts. */
export const gapOf = ({ gap = 'medium' }) => `gap-${gap}`;
/** What a part that is filled in has: its value, from the data that it shows (props.data) or, without any, of its own. empty: what stands for nothing. */
export function keeper(p, empty) {
  let own;
  return {
    get: () => (p.props.data ? (p.read() ?? empty) : (own ?? p.props.value ?? empty)),
    /** quiet: see p.write() */
    set(value, options) {
      if (!p.props.data) own = value;
      p.write(value, options);
    },
  };
}
/** What a sum says as a number. One that is none, or empty, is `none`. */
export const numberOf = (value, none) => (value === '' || value == null || Number.isNaN(+value) ? none : +value);

const CONTROLS = 'button, input, textarea, select, a';
/** What is written in an element, without what its buttons and menus say. */
function wordsIn(node) {
  const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const words = [];
  while (texts.nextNode()) if (!texts.currentNode.parentElement.closest('button, select, style')) words.push(texts.currentNode.data.trim());
  return words.filter(Boolean).join(' ');
}

/** Make an element do what a button does: a press, Enter and Space. What comes back is told on(yes or no) each time that what is in it was drawn. */
export function pressable(node, run) {
  let on = false;
  let role = null;
  const own = (e) => !e.target.closest('button, input, textarea, select, a, label, [role=button]') || e.target.closest('button, input, textarea, select, a, label, [role=button]') === node;
  node.addEventListener('click', (e) => on && own(e) && run(e));
  node.addEventListener('keydown', (e) => {
    if (!on || e.target !== node || (e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
    e.preventDefault();
    run(e);
  });
  return (now) => {
    // (Screen readers leave out what is in a button. So what has buttons and fields of its own is a group that can be pressed.)
    const next = !now ? null : node.querySelector(CONTROLS) ? 'group' : 'button';
    if (next === 'group') {
      const words = wordsIn(node);
      if (node.getAttribute('aria-label') !== words) node.setAttribute('aria-label', words);
    } else if (role === 'group') node.removeAttribute('aria-label');
    if (next === role) return;
    role = next;
    on = now;
    node.classList.toggle('pressable', on);
    if (role) node.setAttribute('role', role);
    else node.removeAttribute('role');
    node.toggleAttribute('tabindex', on);
    if (on) node.tabIndex = 0;
  };
}
