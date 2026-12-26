// Changing labels from Edit labels: what has to be asked first (see LabelQuestions.jsx), and saying what was done, with
// Undo.
import { useEffect, useState } from 'react';
import { deleteLabel, lookup, renameLabel } from '../labelChanges';
import { buildLabelTree, getLabelPrefs, syncLabelPrefs } from '../labels';
import { askUses, movesFor, planMove, usesAfter } from '../labelUses';
import { isUnder, LABEL_MAX, labelKey, listNow } from '../notes';
import { useOnline } from '../hooks';
import { num, t } from '../i18n';

const UNDO_MS = 8000;
export const shownLabel = (path) => path.split('/').join(' › ');

/** open: whether Edit labels shows. say(text, action): see Toast. */
export function useLabelChanges(open, say) {
  // The public notebooks and AI apps that name a label; null while that isn't known.
  const [uses, setUses] = useState(null);
  const online = useOnline();
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    syncLabelPrefs();
    askUses().then((now) => alive && setUses(now));
    return () => {
      alive = false;
    };
  }, [open, online]);

  const [question, setQuestion] = useState(null); // { kind, open, answer(…), and what it is about }
  const ask = (about) => new Promise((resolve) => setQuestion({ ...about, open: true, answer: (a) => (setQuestion((q) => ({ ...q, open: false })), resolve(a)) }));

  const done = (text, { undo }, bodies) => {
    setUses((now) => now && bodies.reduce(usesAfter, now));
    say(text, {
      label: t('Undo'),
      stays: UNDO_MS,
      onClick: () => {
        setUses(uses);
        undo();
      },
    });
  };

  return {
    uses,
    question,
    /** Renames or moves a label; text is what to say then. Resolves to its new path, or null when nothing was changed. */
    async move(from, to, text) {
      const notes = listNow('notes') || [];
      const { extra } = getLabelPrefs();
      const { byKey } = buildLabelTree(notes, extra);
      const merging = lookup([...notes.flatMap((n) => n.tags || []), ...extra].filter((l) => !isUnder(l, from)))(to);
      // (Spelled the way it is there.)
      const target = (merging && byKey.get(labelKey(to))?.path) || to;
      const plan = planMove({ notes, uses, from, to: target });
      let choice = {};
      if (merging || plan.shows.stay || plan.apps.some((a) => a.stay)) {
        choice = await ask({ kind: 'move', from, to: target, merging, plan, count: byKey.get(labelKey(from))?.ids.size || 0 });
        if (!choice) return null;
      }
      const bodies = movesFor({ from, to: target, plan, merging, known: !!uses, ...choice });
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
      const is = (label) => labelKey(label) === node.key;
      const published = !!uses?.notebooks.some((n) => is(n.label));
      const apps = (uses?.apps || []).filter((a) => a.labels.every(is)).map((a) => a.name);
      const choice = await ask({ kind: 'delete', node, published, apps });
      if (!choice) return false;
      const bodies = choice.unpublish && (published || !uses) ? [{ from: node.path, to: null, notebooks: true }] : [];
      done(t('Label deleted'), await deleteLabel(node.path, bodies), bodies);
      return true;
    },
  };
}
