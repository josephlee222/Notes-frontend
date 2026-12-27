import { useMemo, useSyncExternalStore } from 'react';
import { api } from './api';
import { finder } from './fold';
import { accountChanged, onSignOut } from './session';
import { editedAt, moveLabels } from './noteFields';
import { dedupeLabels, labelKey, untouched } from './notes';
import { compareText, msg } from './i18n';

// ---------- Label tree ----------
const listed = (n) => !n.archived && !untouched(n);
/**
 * Every label path becomes a node; parents exist even when no note carries them directly. extra: labels without a note.
 * `ids` are the notes of the whole subtree and `own` counts those with the label itself, archived ones too. `total` is
 * what opening the label lists: the notes of the subtree that `counts` (by default those that aren't archived).
 */
export function buildLabelTree(notes, extra = [], counts = listed) {
  const byKey = new Map();
  const node = (path, depth) => {
    const key = labelKey(path);
    let n = byKey.get(key);
    if (!n) {
      n = { key, path, leaf: path.split('/').pop(), depth, own: 0, total: 0, ids: new Set(), last: '', children: [], parent: null };
      byKey.set(key, n);
      if (depth > 0) {
        const p = node(path.split('/').slice(0, -1).join('/'), depth - 1);
        n.parent = p;
        p.children.push(n);
      }
    }
    return n;
  };
  const visit = (label, note) => {
    const parts = label.split('/').filter(Boolean);
    if (!parts.length) return;
    const leafNode = node(parts.join('/'), parts.length - 1);
    if (note) {
      leafNode.own += 1;
      const one = counts(note) ? 1 : 0;
      for (let n = leafNode; n; n = n.parent) {
        if (!n.ids.has(note.id)) n.total += one;
        n.ids.add(note.id);
        if (editedAt(note) > n.last) n.last = editedAt(note);
      }
    }
  };
  for (const n of notes || []) for (const t of dedupeLabels(n.tags)) visit(t, n);
  for (const t of extra) visit(t, null);
  const roots = [...byKey.values()].filter((n) => !n.parent);
  return { roots, byKey, size: byKey.size };
}

export function sortNodes(list, sort) {
  const az = (a, b) => compareText(a.leaf, b.leaf);
  const cmp = sort === 'used' ? (a, b) => b.total - a.total || az(a, b) : sort === 'recent' ? (a, b) => (b.last > a.last ? 1 : b.last < a.last ? -1 : az(a, b)) : az;
  return [...list].sort(cmp);
}

// Depth-first rows of the tree, honouring which nodes are open.
export function flatten(roots, sort, isOpen = () => true) {
  const out = [];
  const walk = (n) => {
    out.push(n);
    if (n.children.length && isOpen(n)) sortNodes(n.children, sort).forEach(walk);
  };
  sortNodes(roots, sort).forEach(walk);
  return out;
}

/** Tests the paths of labels against what was typed to find one: "work/cl" and "work › cl" find Work/Clients. */
export const labelFinder = (query) => finder(query.replace(/\s*[/／›]\s*/g, '/'));

export const ancestorsOf = (key) => {
  const parts = (key || '').split('/');
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join('/'));
};

// ---------- Colours ----------
export const LABEL_COLORS = {
  red: '#e57373',
  orange: '#ff9f43',
  amber: '#f5b700',
  green: '#4caf50',
  teal: '#26a69a',
  blue: '#5c8df6',
  purple: '#a47de0',
  pink: '#f06292',
  grey: '#9e9e9e',
};
export const COLOR_NAMES = {
  red: msg('Red'),
  orange: msg('Orange'),
  amber: msg('Amber'),
  green: msg('Green'),
  teal: msg('Teal'),
  blue: msg('Blue'),
  purple: msg('Purple'),
  pink: msg('Pink'),
  grey: msg('Grey'),
};

// A label takes its own colour, or else the nearest coloured parent's.
export function colorOf(path, colors) {
  if (!path || !colors) return null;
  let k = labelKey(path);
  while (k) {
    if (colors[k] && LABEL_COLORS[colors[k]]) return LABEL_COLORS[colors[k]];
    k = k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : '';
  }
  return null;
}

// ---------- Prefs: pinned labels, colours, sort, and the labels that aren't on a note ----------
// Kept in the account. This device has its own copy, next to what the server last gave (base): what differs from that
// was changed here, and only that is put into what the server has by now. So changes from two devices both stay.
const KEY = 'notes.labelPrefs';
const EMPTY = { pinned: [], colors: {}, sort: 'az', extra: [] };
const FIELDS = Object.keys(EMPTY);
const whole = (p) => Object.fromEntries(FIELDS.map((k) => [k, p?.[k] || EMPTY[k]]));
// From earlier versions: the labels without a note, which only this browser knew, and the mark for unsent changes.
const OLD_EXTRA = 'notes.extraLabels';
const OLD_DIRTY = 'notes.labelPrefs.dirty';

const stored = (key, none) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? none;
  } catch {
    return none;
  }
};
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

function load() {
  const saved = stored(KEY, {});
  const mine = whole(saved);
  return [{ ...mine, extra: dedupeLabels([...mine.extra, ...stored(OLD_EXTRA, [])]) }, saved.base || (stored(OLD_DIRTY) ? {} : mine)];
}
let [prefs, base] = load();
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};
/** The preferences, or one of them: a component that needs one isn't drawn again when another changes. */
export const useLabelPrefs = (field) => useSyncExternalStore(subscribe, () => (field ? prefs[field] : prefs));
export const getLabelPrefs = () => prefs;

function save(next, server = base) {
  const before = prefs;
  prefs = Object.fromEntries(FIELDS.map((k) => [k, same(before[k], next[k]) ? before[k] : next[k]]));
  base = server;
  localStorage.setItem(KEY, JSON.stringify({ ...prefs, base }));
  localStorage.removeItem(OLD_EXTRA);
  localStorage.removeItem(OLD_DIRTY);
  if (FIELDS.some((k) => before[k] !== prefs[k])) emit();
}

/** What changed between two states of a list of labels, made in a third state of it. */
export const carryList = (list, from, to) => (same(list, from) ? to : moveLabels(list, from, to));
/** The same for the preferences: (now, after, before) takes a change back, (the server's, base, mine) sends one. */
export function carryPrefs(now, from, to) {
  const colors = { ...now.colors };
  for (const k of new Set([...Object.keys(from.colors), ...Object.keys(to.colors)])) {
    if (from.colors[k] === to.colors[k]) continue;
    if (to.colors[k]) colors[k] = to.colors[k];
    else delete colors[k];
  }
  return {
    pinned: carryList(now.pinned, from.pinned, to.pinned),
    colors,
    sort: from.sort === to.sort ? now.sort : to.sort,
    extra: carryList(now.extra, from.extra, to.extra),
  };
}

// (A server from before Dec 2026 says nothing of `extra`: then this device's own stay.)
const given = (answer, extra) => whole({ ...answer, extra: answer.extra || extra });
const unsent = () => !same(prefs, given(base, prefs.extra));
async function exchange() {
  if (accountChanged()) return;
  const theirs = await api('/api/me/label-prefs?extra=1');
  if (!theirs?.pinned) return;
  const next = carryPrefs(given(theirs, whole(base).extra), whole(base), prefs);
  save(next, theirs);
  if (same(next, given(theirs, next.extra))) return;
  const answer = await api('/api/me/label-prefs', { method: 'PUT', body: next });
  save(carryPrefs(given(answer, next.extra), next, prefs), answer);
}
let running = Promise.resolve();
/** Gets what other devices changed and sends what was changed here. Offline it waits for the next time. */
export const syncLabelPrefs = () => (running = running.then(exchange).catch(() => {}));

let timer;
export function setLabelPrefs(patch) {
  save({ ...prefs, ...patch });
  clearTimeout(timer);
  timer = setTimeout(syncLabelPrefs, 600);
}

/** The label tree of these notes and of the labels without one, kept up to date. also: labels to show with them;
 *  counts: see buildLabelTree. */
export function useLabelTree(notes, also, counts) {
  const extra = useLabelPrefs('extra');
  return useMemo(() => buildLabelTree(notes, also ? [...extra, ...also] : extra, counts), [notes, extra, also, counts]);
}

export const isPinned = (path, pinned = prefs.pinned) => pinned.some((p) => labelKey(p) === labelKey(path));
export function togglePin(path) {
  setLabelPrefs({ pinned: isPinned(path) ? prefs.pinned.filter((p) => labelKey(p) !== labelKey(path)) : [...prefs.pinned, path] });
}
export function setLabelColor(path, color) {
  const colors = { ...prefs.colors };
  if (color) colors[labelKey(path)] = color;
  else delete colors[labelKey(path)];
  setLabelPrefs({ colors });
}

// ---------- What this device remembers of labels ----------
// The branches of the menu that are open, the labels opened last (both by key), and the ones Tasks leaves out.
export const OPEN = 'notes.labels.open';
export const RECENT = 'notes.labels.recent';
export const HIDDEN = 'notes.tasks.hiddenLabels';
const lists = new Map();
export function getLabelList(key) {
  if (!lists.has(key)) lists.set(key, stored(key, []));
  return lists.get(key);
}
export const useLabelList = (key) => useSyncExternalStore(subscribe, () => getLabelList(key));
export function setLabelList(key, list) {
  if (same(list, getLabelList(key))) return;
  lists.set(key, list);
  localStorage.setItem(key, JSON.stringify(list));
  emit();
}
export function noteLabelOpened(path) {
  const k = labelKey(path);
  setLabelList(RECENT, [k, ...getLabelList(RECENT).filter((x) => x !== k)].slice(0, 5));
}

// ---------- What only the server knows of labels: see labelMoves.js ----------
export const MOVES = 'notes.labelMoves';
const sendMoves = async (all) => localStorage.getItem(MOVES) && (await import('./labelMoves')).sendMoves(all);
/** Sends what still waits, once the notes are synced. */
export function sendLabelChanges() {
  if (unsent()) syncLabelPrefs();
  sendMoves().catch(() => {});
}
let told = 0;
export function serverTold() {
  told++;
  emit();
}
/** Goes up when the server was told of renamed labels: what it says about notebooks has changed. */
export const useServerTold = () => useSyncExternalStore(subscribe, () => told);

// ---------- Several windows, and signing out ----------
if (typeof window !== 'undefined') {
  window.addEventListener('storage', ({ key }) => {
    if (key && key !== KEY && !lists.has(key)) return;
    lists.clear();
    [prefs, base] = load();
    emit();
  });
}
// A change still waiting is saved first (nobody can undo it any more). The next account starts from empty.
onSignOut('labels', async () => {
  clearTimeout(timer);
  if (unsent()) await syncLabelPrefs();
  await sendMoves(true).catch(() => {});
  [prefs, base] = [EMPTY, {}];
  lists.clear();
  emit();
});
