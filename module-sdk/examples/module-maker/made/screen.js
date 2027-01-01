// Draws the parts of a screen and keeps them right. Each part is an object from the project, { type, name, props, parts? }, and knows nothing of
// the others. Whenever data changes the whole screen is gone through once per frame, and each part changes on the page only what is different: a
// hundred parts take about a millisecond. The maker's canvas draws with this, too: what is planned there is what people get.
import { animate, el, place, reduced } from 'notes-kit';
import { compile, fillIn, isYes } from './expr.js';
import { namesOf, show, t } from './texts.js';
import { PARTS } from './parts/index.js';

/** One letter for the styles: what a row or a column does with its parts. */
const LAYOUT = ['grow'];
/** On the canvas: the words as they are written in the project, and not in the language of the app around it. One that would come to nothing shows what is written. */
const asPlanned = (world) => (text, values) => {
  const own = String(text ?? '');
  const shown = fillIn(world.wordFor?.(own) ?? own, namesOf(values), show);
  return shown.trim() ? shown : own;
};

/**
 * A screen of these parts: makeScreen(parts, world) gives { el, update(parts?) }. world is what is around it:
 *   press(part, event, scope), edited(part, value, scope)   something was done
 *   open(screen, given)                                     a part leads to another screen
 *   changed(name)      what the code set for this part: { hidden, disabled, props } or nothing
 *   canChange(what)    whether this data, by its name, or this thing in a list can be changed here
 *   file(path)         the address of a picture of the module's own
 *   design             true on the maker's canvas: nothing can be pressed, and what is empty shows where it is. With it:
 *                      wordFor(text) a word that the parts have themselves ('Choose') in the project's language; samples(items) things to show in a list that has none
 *   made(part, instance), gone(part)   (optional) to find them again
 */
export function makeScreen(parts, world) {
  const root = el('div', { class: 'screen' });
  const inside = holder(root, world);
  let now = parts;
  const update = (next = now) => {
    now = next;
    inside.update(now, null);
  };
  update();
  return { el: root, update, remove: () => inside.clear() };
}

/** Keeps the parts in `host` as they are in a list: { update(parts, scope), clear() }. */
function holder(host, world) {
  let shown = new Map(); // name -> instance
  return {
    update(parts, scope) {
      const next = new Map();
      for (const part of parts || []) {
        const was = shown.get(part.name);
        const instance = was?.type === part.type ? was : makePart(part, world);
        next.set(part.name, instance);
        // (One that can't be shown leaves the others alone.)
        try {
          instance.update(part, scope);
        } catch (error) {
          console.error(`"${part.name}" can't be shown`, error);
        }
      }
      for (const [name, old] of shown) if (next.get(name) !== old) old.remove();
      shown = next;
      place(host, [...next.values()].map((i) => i.el));
    },
    clear() {
      shown.forEach((i) => i.remove());
      shown.clear();
    },
  };
}

const isThing = (v) => !!v && typeof v === 'object';
/** (What is for the app or the browser, and not for people, isn't translated, and a number stays as it is.) */
const asItIs = (v) => (v == null ? '' : String(v));
const splitPath = (path) => String(path || '').split('.').map((p) => p.trim()).filter(Boolean);

/** One part on the page. */
function makePart(first, world) {
  const kind = PARTS[first.type] || PARTS.unknown;
  let part = first;
  let scope = null; // { item, index } in a list
  let set = null; // what the code says about it
  let busy = false;
  const get = (name) => namesOf(scope)(name);
  const words = world.design ? asPlanned(world) : t;
  const inThing = (name) => isThing(scope?.item) && Object.hasOwn(scope.item, name);

  // What a part gets to work with.
  const p = {
    get name() {
      return part.name;
    },
    get props() {
      return set?.props ? { ...part.props, ...set.props } : part.props || {};
    },
    get scope() {
      return scope;
    },
    design: !!world.design,
    /** The words of this property, translated and filled in. */
    text: (key) => words(p.props[key] ?? '', scope),
    /** The same for any other words of the part. */
    words: (text) => words(text, scope),
    /** One that nobody reads, filled in and no more: the address of a picture, the name of a label. */
    raw: (key) => fillIn(String(p.props[key] ?? ''), get, asItIs),
    /** (On the canvas.) Things for a list that has none. */
    samples: (items) => world.samples?.(items) || [{}],
    /** What a sum comes to, or the number, the list… that the code set instead of one. */
    value(key, otherwise) {
      const source = p.props[key];
      if (source == null || source === '') return otherwise;
      if (typeof source !== 'string') return source;
      const { run, error } = compile(source);
      return error ? otherwise : (run(get) ?? otherwise);
    },
    isYes: (key) => isYes(p.value(key)),
    /** The data that this part shows and changes: props.data is its name, or a path such as item.done. */
    read: () => splitPath(p.props.data).reduce((from, key, i) => (i ? from?.[key] : get(key)), null),
    write(value) {
      const keys = splitPath(p.props.data);
      const last = keys.pop();
      if (last == null) return world.edited(part, value, scope);
      // (One that a thing in a list doesn't have yet is still its own, unless the module has data of that name.)
      const thing = inThing(last) || (isThing(scope?.item) && !(last in world.data)) ? scope.item : world.data;
      const from = keys.length ? keys.reduce((at, key, i) => (i ? at?.[key] : get(key)), null) : thing;
      if (isThing(from)) from[last] = value;
      return world.edited(part, value, scope);
    },
    get locked() {
      const [name] = splitPath(p.props.data);
      return !!set?.disabled || (!!name && !world.canChange((name === 'item' && isThing(scope?.item)) || inThing(name) ? scope.item : name));
    },
    get disabled() {
      return !!set?.disabled;
    },
    /** The address of a picture: one in the package, or any other. */
    file: (path) => world.file(path),
    /** It was pressed: runs the code for it, and then goes to the screen it leads to. Not twice while the first time still takes. */
    async press(event, more) {
      event?.stopPropagation?.();
      if (world.design || busy || p.disabled) return;
      const at = more ? { ...scope, ...more } : scope;
      const done = world.press(part, event, at);
      if (done?.then) {
        busy = true;
        const late = setTimeout(() => view.el.setAttribute('aria-busy', 'true'), 300);
        await done.finally(() => {
          clearTimeout(late);
          busy = false;
          view.el.removeAttribute('aria-busy');
        });
      }
      if (part.props?.opens) world.open(part.props.opens, at?.item);
    },
    /** Whether anything happens when it is pressed. */
    get pressable() {
      return !!part.props?.opens || world.listens?.(part.name) || false;
    },
    /** Its parts, in this element: call it from update(). more: what they know besides, { item, index } for the things of a list. */
    children(host, more) {
      if (!holders.has(host)) holders.set(host, holder(host, world));
      holders.get(host).update(part.parts, more ? { ...scope, ...more } : scope);
      if (p.design) host.toggleAttribute('data-empty', !part.parts?.length);
    },
    /** An element with the parts in it isn't there any more. */
    drop(host) {
      holders.get(host)?.clear();
      holders.delete(host);
    },
    notes: world.notes,
  };
  const holders = new Map();
  const view = kind.make(p);
  view.el.classList.add('part');
  const instance = {
    type: first.type,
    get el() {
      return view.el;
    },
    view,
    update(next, where) {
      part = next;
      scope = where;
      set = world.changed?.(part.name) || null;
      const showWhen = part.props?.showWhen;
      const hidden = set?.hidden ?? (showWhen ? !isYes(compile(showWhen).error || compile(showWhen).run(get)) : false);
      toggle(view.el, hidden && !p.design);
      if (p.design) {
        view.el.dataset.part = part.name;
        view.el.toggleAttribute('data-sometimes', !!showWhen);
        view.el.toggleAttribute('data-away', hidden);
      }
      for (const name of LAYOUT) view.el.toggleAttribute(`data-${name}`, !!part.props?.[name]);
      if (!hidden || p.design) view.update();
    },
    remove() {
      holders.forEach((h) => h.clear());
      view.remove?.();
      world.gone?.(part.name, instance);
      view.el.remove();
    },
  };
  world.made?.(part.name, instance);
  return instance;
}

// What comes and goes does so softly, but not when the screen is only just there.
const settled = new WeakSet();
function toggle(node, hide) {
  if (node.hidden === hide && settled.has(node)) return;
  const first = !settled.has(node);
  settled.add(node);
  node.hidden = hide;
  if (!first && !hide && !reduced()) animate(node, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
}
