// What the maker sees of a module while it runs in the frame of the preview. runner.js fetches this only once something is to be seen: the data under the preview, or each
// step as it runs.
//   maker -> here   data { on }; get { name }; set { name, value }; reset { name }
//   here -> maker   data { values, more, all }: what it is, those that changed or all of it; more: how long those really are that were cut; value { name, value }: one, whole
//                   ran { rows: [[site, times, value?]], pressed: [{ parts, enter }] }: see makeTrace()
const LIST = 100; // things of a list, and letters of a text, that are told without being asked
const TEXT = 5000;

/** So much of it as one can look at: { value, more: how long it is when that isn't all }. */
function cut(value) {
  const most = typeof value === 'string' ? TEXT : Array.isArray(value) ? LIST : Infinity;
  return value?.length > most ? { value: value.slice(0, most), more: value.length } : { value };
}

/**
 * Tells the data of the module, for as long as it is on: all of it at first, then what changed, a few times a second at most. Gives a function for each thing that the maker
 * says. kit: kit.js of the module; say: see runner.js.
 */
export function watchData({ kit, say, every = 100 }) {
  const waiting = new Set();
  let stop = null;
  let timer = 0;
  function tell(names, more) {
    const now = { values: {}, more: {}, ...more };
    for (const name of names) {
      try {
        const { value, more: long } = cut(kit.data[name]);
        now.values[name] = kit.plain(value);
        if (long) now.more[name] = long;
      } catch {
        // (A thing that has itself in it, say: the messages tell about that.)
      }
    }
    say('data', now);
  }
  const changed = (names) => {
    names.forEach((name) => waiting.add(name));
    timer ||= setTimeout(() => {
      timer = 0;
      const all = [...waiting];
      waiting.clear();
      if (stop) tell(all);
    }, every);
  };
  return {
    data({ on }) {
      if (!on) {
        stop?.();
        stop = null;
      } else {
        stop ||= kit.$onData(changed);
        tell(Object.keys(kit.data), { all: true });
      }
    },
    get: ({ name }) => say('value', { name, value: kit.plain(kit.data[name]) }),
    // (As the module does it itself: the screen, when.changes and what is kept follow.)
    set({ name, value }) {
      if (name in kit.data) kit.data[name] = value;
    },
    reset({ name }) {
      if (name in kit.data) kit.reset(name);
    },
  };
}

const LETTERS = 60;
const NONE = Symbol('nothing was seen');
/** So much of a value as stands beside a step: { kind, v }. 'thing' has no v where it has no text that says which one it is, and nothing comes of one that can't be looked at. */
export function short(value) {
  const say = (kind, v) => ({ kind, ...(v !== undefined && { v }) });
  const text = (v) => say('text', v.length > LETTERS ? `${v.slice(0, LETTERS)}…` : v);
  try {
    if (value == null) return say('nothing');
    if (typeof value === 'boolean') return say('yesno', value);
    if (typeof value === 'number') return say('number', value);
    if (typeof value === 'string') return text(value);
    if (Array.isArray(value)) return say('list', value.length);
    const first = typeof value === 'object' && Object.keys(value).find((key) => key !== 'id' && typeof value[key] === 'string' && value[key].trim());
    return { ...(first && text(value[first])), kind: 'thing' };
  } catch {
    return undefined;
  }
}

/**
 * What answers the marks that code/marks.js puts into the scripts: at(site), saw(site, value) => value, on(site, fn) => fn. It tells what ran a few times a second at most, and
 * each site once in that with how often it did: so a loop that turns a million times is one row. Sites come in the order in which they ran first. pressed: what somebody
 * pressed in the page, { parts: [the part, the one around it, …], enter: true when it was that key in a field }.
 */
export function makeTrace({ count, say, every = 50 }) {
  const times = new Uint32Array(count);
  const order = new Uint32Array(count);
  const last = new Array(count).fill(NONE); // what was seen there
  let many = 0;
  let pressed = [];
  let timer = 0;
  function send() {
    timer = 0;
    const rows = Array.from(order.subarray(0, many), (site) => {
      const value = last[site] === NONE ? undefined : short(last[site]);
      const row = value ? [site, times[site], value] : [site, times[site]];
      times[site] = 0;
      last[site] = NONE;
      return row;
    });
    const told = pressed;
    many = 0;
    pressed = [];
    say('ran', { rows, pressed: told });
  }
  const soon = () => (timer ||= setTimeout(send, every));
  const at = (site) => {
    if (!times[site]++) {
      order[many++] = site;
      soon();
    }
  };
  function press(e) {
    const enter = e.type === 'keydown';
    if (enter && (e.key !== 'Enter' || e.isComposing || !e.target.matches?.('input'))) return;
    const parts = [];
    for (let node = e.target.closest?.('[data-part]'); node; node = node.parentElement?.closest('[data-part]')) parts.push(node.dataset.part);
    if (!parts.length) return;
    pressed.push({ parts, enter });
    soon();
  }
  return { at, press, saw: (site, value) => (last[site] = value), on: (site, fn) => (typeof fn === 'function' ? (...given) => (at(site), fn(...given)) : fn) };
}
