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

/** Make an element do what a button does: a press, Enter and Space. on: whether it does. */
export function pressable(node, run) {
  let on = false;
  const own = (e) => !e.target.closest('button, input, textarea, select, a, label, [role=button]') || e.target.closest('button, input, textarea, select, a, label, [role=button]') === node;
  node.addEventListener('click', (e) => on && own(e) && run(e));
  node.addEventListener('keydown', (e) => {
    if (!on || e.target !== node || (e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
    e.preventDefault();
    run(e);
  });
  return (now) => {
    if (now === on) return;
    on = now;
    node.classList.toggle('pressable', on);
    if (on) node.setAttribute('role', 'button');
    else node.removeAttribute('role');
    node.toggleAttribute('tabindex', on);
    if (on) node.tabIndex = 0;
  };
}
