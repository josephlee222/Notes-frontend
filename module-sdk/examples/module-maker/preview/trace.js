// What ran in the module while "See it run" is on: a list of events with their steps, and the blocks or lines that light up just now. The frame tells it (standalone/watch.js),
// preview/Steps.jsx and the editors show it. Only fetched when that is switched on. No React here.
import { reduced } from 'notes-kit';
import { isField } from '../blocks/edit.js';
import { kindOf } from '../model/catalogue.js';
import { codeOf } from '../model/logic.js';
import { findPart } from '../model/project.js';
import { eventText, outcome, stepText } from './stepText.js';

const EVENTS = 40;
const LIT = 900; // ms that one stays lit
const GAP = 220; // ms from one to the next, and less when many wait…
const BEHIND = 1500; // …so that none lights later than this after it ran
const WAITING = 50; // more than so many don't wait: they light at once

const NOTHING = { events: [], lit: new Map(), ran: new Map() };
const nameOf = (file) => file.replace(/\.js$/, '');
const textOf = (project, file) => project.files[file] ?? codeOf(project, nameOf(file)).code;
const same = (a, b) => a.when === b.when && a.of === b.of && a.name === b.name;
const placeOf = ({ file, at }) => `${file} ${at}`;

/**
 * makeTrace() gives { state, project, onChange(fn), begin(run), take(rows, pressed, run), clear(), stop() }. run: what makeRun() gave, with marks; project: the one that runs.
 * state, a new one after each change:
 *   events   [{ id, line: true }: it started again, or { id, text, time, times, steps, hint? }], the newest at the end
 *            steps: [{ file, line, block?, at, kind, text, category?, says }]: at: the id of the block or the line; says: 'Yes', '= 4', '12×' or ''
 *            hint: the part that was pressed without anything that comes of it
 *   lit      Map: file -> Set of blocks' ids and lines
 *   ran      Map: file -> Map: block's id or line -> { says, stack }: what stands beside it until the same runs again
 * still: everything lights at once and stays so until something else runs. seen: whether anybody sees this page. Both are asked each time.
 */
export function makeTrace({ now = Date.now, still = reduced, seen = () => document.visibilityState === 'visible' } = {}) {
  const listeners = new Set();
  const known = new WeakMap(); // run -> what its marks stand for
  const owners = new WeakMap(); // run -> Map: root of a mark -> id of the event that it belongs to
  let last = null; // the project that ran
  let id = 0;
  let queue = []; // what still has to light: [{ file, at, stack, starts, says }]
  let gap = GAP;
  let next = 0; // when the first of them may
  let until = new Map(); // place -> { file, at, until }: what is lit
  let timer = 0;

  const it = {
    state: NOTHING,
    get project() {
      return last;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** It starts again. What stands beside blocks and lines isn't true any more where they were changed. */
    begin({ project }) {
      const ran = new Map([...it.state.ran].filter(([file]) => last && textOf(project, file) === textOf(last, file)));
      last = project;
      const { events } = it.state;
      put({ ran, ...(events.length && !events.at(-1).line && { events: [...events, { id: ++id, line: true }] }) });
    },
    take(rows, pressed, run) {
      const sites = sitesOf(run);
      const mine = owners.get(run) || owners.set(run, new Map()).get(run);
      const events = [...it.state.events];
      const touched = new Set();
      const begun = new Set();
      /** The event of this id, to change it. */
      const open = (of) => {
        const at = events.findIndex((event) => event.id === of);
        if (at >= 0 && !touched.has(of)) events[at] = { ...events[at], steps: [...events[at].steps] };
        touched.add(of);
        return events[at];
      };
      /** stack: what runs then; there may be several for the same event. */
      const begin = (what, { times = 1, stack, hint } = {}) => {
        const before = events.at(-1);
        const again = before?.what && same(before.what, what);
        if (again && begun.has(before.id) && before.stack !== stack) return open(before.id);
        // (The same right after: one that is counted, with what came of it now.)
        if (again) Object.assign(open(before.id), { time: now(), times: before.times + times, steps: [], stack, hint });
        else events.push({ id: ++id, what, text: eventText(run.project, what), time: now(), times, steps: [], stack, hint });
        begun.add(events.at(-1).id);
        return open(events.at(-1).id);
      };
      for (const press of pressed) {
        const hint = hintOf(run, press);
        if (hint) begin({ when: 'pressed', of: hint }, { hint });
      }
      const lights = new Map();
      let event = null;
      for (const [n, times, value] of rows) {
        const site = sites[n];
        if (site.kind === 'start') {
          // (A function of its own was called by what ran just before it.)
          if (site.what.when || !event) event = begin(site.what, { times, stack: site.stack });
          mine.set(site.root, event.id);
        } else {
          event = open(mine.get(site.root)) || begin(sites[site.root].what, { stack: site.stack });
          count(event.steps, { site, sites, times, value, run });
        }
        const place = placeOf(site);
        lights.set(place, { site, event, starts: lights.get(place)?.starts || site.kind === 'start' });
      }
      if (touched.size) put({ events: events.slice(-EVENTS) });
      light([...lights.values()].map(({ site, starts, event: { steps } }) => ({ file: site.file, at: site.at, stack: site.stack, starts, says: stepAt(steps, site)?.says })));
    },
    clear() {
      forget();
      put(NOTHING);
    },
    stop() {
      it.clear();
      listeners.clear();
    },
  };
  function put(what) {
    it.state = { ...it.state, ...what };
    listeners.forEach((fn) => fn());
  }

  // ---- What lights up ----

  function forget() {
    clearTimeout(timer);
    queue = [];
    gap = GAP;
    timer = next = 0;
    until = new Map();
  }
  function light(more) {
    if (!more.length) return;
    queue.push(...more);
    const all = queue;
    if (!seen()) {
      forget();
      return void put({ lit: new Map(), ran: after(all) });
    }
    if (still()) {
      const fresh = more.some(({ starts }) => starts);
      forget();
      return void put({ lit: asSets([...(fresh ? [] : [...it.state.lit].flatMap(([file, set]) => [...set].map((at) => ({ file, at })))), ...all]), ran: after(all) });
    }
    gap = Math.min(gap, BEHIND / queue.length);
    next = Math.min(next, now() + gap);
    clearTimeout(timer);
    return turn();
  }
  /** Lights what it is time for, and takes the light from what had it long enough. */
  function turn() {
    const time = now();
    const own = [];
    while (queue.length && (queue.length > WAITING || time >= next)) {
      own.push(queue.shift());
      next = time + gap;
    }
    if (!queue.length) gap = GAP;
    for (const one of own) until.set(placeOf(one), { file: one.file, at: one.at, until: time + LIT });
    for (const [place, one] of until) if (one.until <= time) until.delete(place);
    put({ lit: asSets([...until.values()]), ...(own.length && { ran: after(own) }) });
    const due = Math.min(queue.length ? next : Infinity, ...[...until.values()].map((one) => one.until));
    timer = due < Infinity ? setTimeout(turn, Math.max(due - time, 1)) : 0;
  }
  function asSets(all) {
    const lit = new Map();
    for (const { file, at } of all) lit.set(file, (lit.get(file) || new Set()).add(at));
    return lit;
  }
  /** What stands beside them once these ran: of a stack that begins again, nothing at first. */
  function after(all) {
    const ran = new Map([...it.state.ran].map(([file, of]) => [file, new Map(of)]));
    for (const { file, at, stack, starts, says } of all) {
      const of = ran.get(file) || ran.set(file, new Map()).get(file);
      if (starts) for (const [key, one] of of) if (one.stack === stack) of.delete(key);
      if (says) of.set(at, { says, stack });
    }
    return ran;
  }

  // ---- What the marks stand for ----

  function sitesOf(run) {
    if (known.has(run)) return known.get(run);
    const { project } = run;
    const made = new Map([...new Set(run.sites.map(({ path }) => path))].map((path) => [path, project.files[path] == null ? codeOf(project, nameOf(path)) : { code: project.files[path] }]));
    const kinds = new Map(); // place of a block -> what its lines are
    const all = run.sites.map(({ path, line, kind, root, of, when, name }) => {
      const { lines, heads } = made.get(path);
      const block = (lines && ((kind === 'if' && heads[line]) || lines[line - 1])) || undefined;
      const site = { file: path, line, kind, root, of, block, at: block ?? line, ...(kind === 'start' && { what: { when, of, name } }) };
      if (block && kind !== 'start' && kind !== 'turn') kinds.set(placeOf(site), [...(kinds.get(placeOf(site)) || []), kind]);
      return site;
    });
    for (const site of all) {
      const own = kinds.get(placeOf(site));
      site.stack = placeOf(all[site.root]);
      site.code = made.get(site.file).code;
      // (Of a block that takes several steps none says what came of all of it.)
      site.isSaid = !own || own.length === 1 || own.every((kind) => kind === 'if');
    }
    known.set(run, all);
    return all;
  }
  return it;
}

const stepAt = (steps, { file, at }) => steps.find((step) => step.file === file && step.at === at);
/** One more of these steps, or one of them once more. A block that takes several steps is one, and so is a line: what it says is that of its `if` or its loop, if it has one. */
function count(steps, { site, sites, times, value, run }) {
  const isTurn = site.kind === 'turn';
  const place = isTurn ? sites[site.of] : site;
  const at = steps.indexOf(stepAt(steps, place));
  const was = steps[at];
  if (isTurn && !was) return;
  const { file, line, block, kind } = place;
  const step = was ? { ...was } : { file, line, block, at: place.at, kind, n: site, times: 0, turns: 0, value: undefined, ...stepText(run.project, place, place.code) };
  if (isTurn) step.turns += times;
  else {
    if (step.kind === 'do' && kind !== 'do') Object.assign(step, { kind, n: site, times: 0, value: undefined });
    if (step.n === site) step.times += times;
    if (step.kind === kind && site.isSaid && value) step.value = value;
  }
  step.says = outcome(step);
  if (was) steps[at] = step;
  else steps.push(step);
}

/** The part that was pressed and that looks as if something should come of it, where nothing does: the first thing that one wonders about. */
function hintOf({ project, sites }, { parts, enter, isBar }) {
  for (const name of parts) {
    const part = isBar ? Object.values(project.screens).flatMap((screen) => screen.bar).find((button) => button.name === name) : findPart(project, name)?.part;
    const kind = kindOf(part?.type);
    if (!part || !(isBar || (isField(part.type) ? enter : !enter && kind?.group === 'press' && kind.pressed))) continue;
    const does = (part.props ?? part).opens || sites.some((site) => site.when === 'pressed' && (site.of ?? name) === name);
    return does ? null : name;
  }
  return null;
}
