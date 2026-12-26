// A ```flashcards code block in a note: its cards as a list, and the lines that aren't cards yet.
import { asks, parse, scriptOf } from './cards.js';
import { el, icon, rich } from './dom.js';
import { connect, onContext, ui } from './notes-sdk.js';
import { setLanguage, t, tn } from './words.js';

const root = document.getElementById('root');
const FEW = 8; // a long list starts folded, so the note stays readable
let all = false;
let before = null; // the cards drawn last time, to let only new ones move in

function draw({ code = '' }) {
  const { cards, odd } = parse(code);
  const seen = new Set();
  const row = (c) => {
    const key = `${c.front}\n${c.back}`;
    seen.add(key);
    return el(
      'li',
      { class: before && !before.has(key) ? 'in' : '' },
      el('div', { class: 'rich' }, rich(c.front)),
      c.both ? el('span', { class: 'way', role: 'img', title: t('Asked both ways'), 'aria-label': t('Asked both ways') }, icon('both')) : el('span', { class: 'way' }),
      el('div', { class: 'rich back' }, rich(c.back)),
    );
  };
  const fold = !all && cards.length > FEW + 2;
  const shown = fold ? cards.slice(0, FEW) : cards;
  if (scriptOf(cards)) root.lang = scriptOf(cards);
  root.replaceChildren(
    ...[
      cards.length > 0 && el('ul', null, shown.map(row)),
      odd.length > 0 &&
        el(
          'div',
          { class: 'odd' },
          el('p', null, tn(odd.length, 'Not a card yet. Write it as question :: answer', 'Not cards yet. Write them as question :: answer')),
          odd.slice(0, 5).map((line) => el('p', { class: 'line' }, line)),
        ),
      el(
        'footer',
        null,
        el('span', null, tn(asks(cards).length, '{n} card', '{n} cards')),
        fold && el('button', { class: 'button text', type: 'button', onclick: () => ((all = true), draw({ code })) }, t('Show all')),
        cards.length > 0 && el('button', { class: 'button text', type: 'button', onclick: () => ui.navigate('/m/flashcards') }, t('Study')),
      ),
    ].filter(Boolean),
  );
  if (!fold) before = seen;
  else before = new Set(cards.map((c) => `${c.front}\n${c.back}`));
}

connect().then(({ language }) => {
  setLanguage(language);
  onContext(draw);
});
