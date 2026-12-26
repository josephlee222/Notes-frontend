// Changing labels from Edit labels: what has to be asked first (see LabelQuestions.jsx), and saying what was done, with
// Undo.
import { useEffect, useRef, useState } from 'react';
import { deleteLabel, lookup, renameLabel } from '../labelChanges';
import { ancestorsOf, buildLabelTree, getLabelPrefs, syncLabelPrefs } from '../labels';
import { followUses, movesFor, planMove } from '../labelUses';
import { isUnder, LABEL_MAX, labelKey, listNow } from '../notes';
import { useOnline } from '../hooks';
import { num, t } from '../i18n';

const UNDO_MS = 8000;
export const shownLabel = (path) => path.split('/').join(' › ');

/** open: whether Edit labels shows. say(text, action): see Toast. */
export function useLabelChanges(open, say) {
  // The public notebooks and AI apps that name a label; null while that isn't known.
  const [uses, setUses] = useState(null);
  const [server] = useState(() => followUses(setUses));
  const online = useOnline();
  useEffect(() => {
    if (!open) return;
    syncLabelPrefs();
    server.ask();
  }, [open, online, server]);
  // The label (by key) that waits for them: a change that could show notes to more people doesn't go ahead without.
  const [checking, setChecking] = useState(null);
  const usesFor = async (label) => {
    setChecking(labelKey(label));
    const known = await server.now();
    setChecking(null);
    return { known, unsure: !known && navigator.onLine };
  };

  const [question, setQuestion] = useState(null); // { key, kind, open, answer(…), and what it is about }
  const last = useRef(Promise.resolve());
  // One after another.
  const ask = (about) =>
    (last.current = last.current.then(
      () => new Promise((resolve) => setQuestion({ ...about, key: Date.now(), open: true, answer: (a) => (setQuestion((q) => ({ ...q, open: false })), resolve(a)) })),
    ));

  const done = (text, { undo }, bodies) => {
    const untold = server.told(bodies);
    say(text, {
      label: t('Undo'),
      stays: UNDO_MS,
      onClick: () => {
        untold();
        undo();
      },
    });
  };

  return {
    uses,
    checking,
    question,
    /** Renames or moves a label; text is what to say then. Resolves to its new path, or null when nothing was changed. */
    async move(from, to, text) {
      const { known, unsure } = await usesFor(from);
      const notes = listNow('notes') || [];
      const { extra } = getLabelPrefs();
      const { byKey } = buildLabelTree(notes, extra);
      const has = lookup([...notes.flatMap((n) => n.tags || []), ...extra].filter((l) => !isUnder(l, from)));
      const merging = has(to);
      // (Spelled the way it is there.)
      const target = (merging && byKey.get(labelKey(to))?.path) || to;
      const plan = planMove({ notes, uses: known, from, to: target, has });
      const intoAnother = ancestorsOf(labelKey(target)).some((label) => !isUnder(from, label));
      let choice = {};
      if (merging || plan.shows.stay || plan.apps.some((a) => a.stay) || (unsure && intoAnother)) {
        choice = await ask({ kind: 'move', from, to: target, merging, plan, unsure, count: byKey.get(labelKey(from))?.ids.size || 0 });
        if (!choice) return null;
      }
      const bodies = movesFor({ from, to: target, plan, merging, known: !!known, ...choice });
      const change = await renameLabel(from, target, bodies);
      if (!change) {
        say(t('That name is too long: labels can have up to {n} characters, with everything they are nested under', { n: num(LABEL_MAX) }));
        return null;
      }
      done(merging ? t('Merged into {label}', { label: shownLabel(target) }) : text, change, bodies);
      return target;
    },
    /** Asks, and deletes a label (a node of the tree). Resolves to whether it did. */
    async remove(node) {
      const { known, unsure } = await usesFor(node.path);
      const is = (label) => labelKey(label) === node.key;
      const published = !!known?.notebooks.some((n) => is(n.label));
      const apps = (known?.apps || []).filter((a) => a.labels.every(is)).map((a) => a.name);
      const choice = await ask({ kind: 'delete', node, published, apps, unsure });
      if (!choice) return false;
      const bodies = choice.unpublish && (published || !known) ? [{ from: node.path, to: null, notebooks: true }] : [];
      done(t('Label deleted'), await deleteLabel(node.path, bodies), bodies);
      return true;
    },
  };
}
