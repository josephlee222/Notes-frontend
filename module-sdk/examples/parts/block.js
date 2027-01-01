// A code block: each line of its text is a row that can be ticked off. What someone types in the note at the same moment isn't lost (changesTo), and
// Ctrl+Z takes a tick back (historyOf).
import { changesTo, el, historyOf, place, snack, start, t, trouble, undoKey } from 'notes-kit';
import { block, context, onContext, ui } from 'notes-sdk';
import { toggled } from './lines.js';

const root = el('div', { class: 'rows', style: { padding: '8px 12px' } });
document.body.append(root);

const changes = changesTo({
  read: () => context().code ?? '',
  write: block.update,
  saved(change, was, now) {
    history.saved(change, was, now);
    draw();
  },
  lost(change, error) {
    history.lost();
    draw();
    ui.toast(trouble(error, t("Couldn't save that. Try again.")));
  },
});
const change = (edit, more) => {
  changes.make({ edit, ...more });
  draw();
};
const history = historyOf({ changes: () => changes, change });

function draw() {
  const { editable } = context();
  const lines = changes.text().split('\n');
  place(
    root,
    lines.map((line, i) => {
      const row = root.children[i] || el('label', { style: { display: 'flex', gap: '8px', padding: '4px' } }, el('input', { type: 'checkbox', onchange: () => change(toggled(i, row.words.textContent)) }), el('span'));
      const [tick, words] = row.children;
      tick.checked = line.startsWith('x ');
      tick.disabled = !editable;
      words.textContent = line.replace(/^x /, '');
      row.words = words;
      return row;
    }),
  );
}

addEventListener('keydown', (e) => {
  const way = undoKey(e);
  if (!way) return;
  e.preventDefault();
  history[way]();
});

start({
  run() {
    onContext(() => {
      changes.heard();
      draw();
    });
  },
}).catch((e) => snack(e.message));
