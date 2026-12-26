import { useSyncExternalStore } from 'react';
import { api } from './api';
import { onSignOut } from './session';
import { editedAt } from './noteFields';
import { dedupeLabels, getExtraLabels, labelKey } from './notes';
import { locale, msg } from './i18n';

// ---------- Label tree ----------
// Every label path becomes a node; parents exist even when no note carries them directly.
// `total` counts each note once across the whole subtree, so it matches what opening the
// label lists (Travel = its own notes plus everything under Travel/...).
export function buildLabelTree(notes, extra = []) {
  const byKey = new Map();
  const node = (path, depth) => {
    const key = labelKey(path);
    let n = byKey.get(key);
    if (!n) {
      n = { key, path, leaf: path.split('/').pop(), depth, own: 0, ids: new Set(), last: '', children: [], parent: null };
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
      for (let n = leafNode; n; n = n.parent) {
        n.ids.add(note.id);
        if (editedAt(note) > n.last) n.last = editedAt(note);
      }
    }
  };
  for (const n of notes || []) for (const t of dedupeLabels(n.tags)) visit(t, n);
  for (const t of [...getExtraLabels(), ...extra]) visit(t, null);
  for (const n of byKey.values()) n.total = n.ids.size;
  const roots = [...byKey.values()].filter((n) => !n.parent);
  return { roots, byKey, size: byKey.size };
}

export function sortNodes(list, sort) {
  const lang = locale();
  const az = (a, b) => a.leaf.localeCompare(b.leaf, lang, { sensitivity: 'base', numeric: true });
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

// ---------- Prefs: pinned labels, colours, sort ----------
// Kept on this device and, once the server supports it, in the account so they follow the user.
const KEY = 'notes.labelPrefs';
const DIRTY = 'notes.labelPrefs.dirty';
const EMPTY = { pinned: [], colors: {}, sort: 'az' };
const load = () => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return EMPTY;
  }
};
let state = load();
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const useLabelPrefs = () => useSyncExternalStore(subscribe, () => state);
export const getLabelPrefs = () => state;

let serverOk = null; // null: unknown, false: endpoint missing
async function push() {
  if (serverOk === false) return;
  try {
    await api('/api/me/label-prefs', { method: 'PUT', body: state });
    serverOk = true;
    localStorage.removeItem(DIRTY);
  } catch (e) {
    if (e.status === 404 || e.status === 405) serverOk = false;
  }
}
let timer;
export function setLabelPrefs(patch) {
  state = { ...state, ...patch };
  localStorage.setItem(KEY, JSON.stringify(state));
  localStorage.setItem(DIRTY, '1');
  emit();
  clearTimeout(timer);
  timer = setTimeout(push, 600);
}
export async function pullLabelPrefs() {
  try {
    const data = await api('/api/me/label-prefs');
    serverOk = true;
    if (localStorage.getItem(DIRTY)) return push();
    if (data && typeof data === 'object') {
      state = { ...EMPTY, ...data, colors: data.colors || {}, pinned: data.pinned || [] };
      localStorage.setItem(KEY, JSON.stringify(state));
      emit();
    }
  } catch (e) {
    if (e.status === 404 || e.status === 405) serverOk = false;
  }
}

// Sign-out: save a change still waiting to be sent, then start the next account from empty.
onSignOut('labels', async () => {
  clearTimeout(timer);
  if (localStorage.getItem(DIRTY)) await push();
  state = EMPTY;
  serverOk = null;
  emit();
});

export const isPinned = (path, prefs = state) => (prefs.pinned || []).some((p) => labelKey(p) === labelKey(path));
export function togglePin(path) {
  const pinned = state.pinned || [];
  setLabelPrefs({ pinned: isPinned(path) ? pinned.filter((p) => labelKey(p) !== labelKey(path)) : [...pinned, path] });
}
export function setLabelColor(path, color) {
  const colors = { ...(state.colors || {}) };
  if (color) colors[labelKey(path)] = color;
  else delete colors[labelKey(path)];
  setLabelPrefs({ colors });
}
// Keep pins and colours with a label (and the labels nested in it) when it is renamed.
export function moveLabelPrefs(from, to) {
  const fk = labelKey(from);
  const tk = labelKey(to);
  const colors = {};
  for (const [k, v] of Object.entries(state.colors || {})) {
    colors[k === fk ? tk : k.startsWith(`${fk}/`) ? tk + k.slice(fk.length) : k] = v;
  }
  const pinned = (state.pinned || []).map((p) => {
    const k = labelKey(p);
    return k === fk ? to : k.startsWith(`${fk}/`) ? to + p.slice(from.length) : p;
  });
  setLabelPrefs({ colors, pinned: dedupeLabels(pinned) });
}
// Deleting a label only removes that label from notes, so only its own pin and colour go.
export function removeLabelPrefs(path) {
  const k = labelKey(path);
  const colors = { ...(state.colors || {}) };
  delete colors[k];
  setLabelPrefs({ colors, pinned: (state.pinned || []).filter((p) => labelKey(p) !== k) });
}

// ---------- Recently opened labels (this device) ----------
const RECENT = 'notes.labels.recent';
export const getRecentLabels = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT) || '[]');
  } catch {
    return [];
  }
};
export function noteLabelOpened(path) {
  if (!path) return;
  const k = labelKey(path);
  const list = [k, ...getRecentLabels().filter((x) => x !== k)].slice(0, 5);
  localStorage.setItem(RECENT, JSON.stringify(list));
}

// ---------- Which tree nodes are open (this device) ----------
const OPEN = 'notes.labels.open';
export const getOpenLabels = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(OPEN) || '[]'));
  } catch {
    return new Set();
  }
};
export const saveOpenLabels = (set) => localStorage.setItem(OPEN, JSON.stringify([...set]));
