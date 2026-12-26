// Which notes an AI app may see: all of them, or only the ones with some labels. LabelLimit.jsx draws the choice.
import { useMemo, useRef, useState } from 'react';
import { useNotes, useSyncState } from '../hooks';
import { flatten, useLabelTree } from '../labels';
import { addLabel, labelKey, typedLabel } from '../notes';

/** The most labels one app can be limited to (app/mcp_api.py). */
export const LIMIT_MAX = 20;
const COMMA = /[,，、]/;
const LAST_COMMA = /^(.*)[,，、](.*)$/s;

/**
 * The labels with the typed ones added. Commas part them, unless the whole text is a label people have (`known`), and
 * one that exists is spelled the way it is there.
 */
export function withTyped(labels, text, known) {
  const find = (label) => known.find((k) => labelKey(k) === labelKey(label));
  const typed = find(text) ? [text] : text.split(COMMA);
  return typed.reduce((all, label) => addLabel(all, find(typedLabel(label)) || find(label) || typedLabel(label)), labels);
}

/**
 * [labels, text left in the field] while typing: a comma finishes a label, except where one goes on like that
 * ("Rome," of "Rome, Italy").
 */
export function atComma(labels, text, known) {
  const m = LAST_COMMA.exec(text);
  if (!m || known.some((k) => labelKey(k).startsWith(labelKey(text)))) return [labels, text];
  return [withTyped(labels, m[1], known), m[2].trimStart()];
}

/** The choice as it starts: null is all notes, [] is labels that are still to be chosen. */
export const choiceOf = (labels) => ({ only: !!labels, labels: labels || [], text: '', asked: false });
const taken = (choice, known) => ({ ...choice, labels: withTyped(choice.labels, choice.text, known), text: '' });

/**
 * [what to save, the choice then]. To save: null for all notes, else the labels with the one still in the field, so an
 * app never sees more because a label wasn't confirmed. Undefined when some labels were chosen and there are none.
 */
export function finish(choice, known) {
  if (!choice.only) return [null, choice];
  const next = { ...taken(choice, known), asked: true };
  return [next.labels.length && next.labels.length <= LIMIT_MAX ? next.labels : undefined, next];
}

/** The labels that no note has, with the one being typed unless it may still become one of `known`. */
export function unusedLabels({ labels, text, composing }, known) {
  const unfinished = composing || known.some((k) => labelKey(k).includes(labelKey(text)));
  const all = unfinished ? labels : withTyped(labels, text, known);
  return all.filter((l) => !known.some((k) => labelKey(k) === labelKey(l)));
}

/** The choice as state, for <LabelLimit>. read() gives what to save (see finish); when it is undefined the field says why. */
export function useLabelLimit(labels = null) {
  const notes = useNotes();
  const tree = useLabelTree(notes);
  const known = useMemo(() => flatten(tree.roots).map((n) => n.path), [tree]);
  // Until this device has all notes, a label that isn't on any of them may still exist.
  const complete = !!useSyncState().lastSync;
  const [now, set] = useState(() => choiceOf(labels));
  const field = useRef(null);
  return {
    ...now,
    known,
    field,
    unused: complete ? unusedLabels(now, known) : [],
    problem: now.labels.length > LIMIT_MAX ? 'many' : now.asked && !now.labels.length && !now.text ? 'none' : null,
    choose: (only) => set((s) => ({ ...s, only, asked: false })),
    /** Chips picked, removed or cleared. */
    setLabels: (list) => set((s) => ({ ...s, labels: list })),
    type: (text, composing) =>
      set((s) => {
        const [list, rest] = composing ? [s.labels, text] : atComma(s.labels, text, known);
        return { ...s, labels: list, text: rest, composing };
      }),
    /** What is in the field becomes a label. */
    take: () => set((s) => taken(s, known)),
    reset: () => set(choiceOf(null)),
    read: () => {
      const [labels, next] = finish(now, known);
      set(next);
      if (labels === undefined) field.current?.focus();
      return labels;
    },
  };
}
