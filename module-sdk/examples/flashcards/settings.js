// How the person studies: a deck's own settings, and those for all of them. Each change is kept at once.
import { canSay, languageOf, onVoices, spoken } from './speech.js';
import { el } from './dom.js';
import { choose, dialog, select } from './ui.js';
import { language, languageName, percent, t, tn } from './words.js';

const LIMITS = [0, 5, 10, 15, 20, 30, 50, 100];
const NO_LIMIT = 9999;
const SHARES = [0.8, 0.85, 0.9, 0.93, 0.95];

const withNow = (list, value) => (value == null || list.includes(value) ? list : [...list, value].sort((a, b) => a - b));
const close = () => [{ label: t('Done'), value: null, primary: true }];

/** The settings of one deck. */
export function deckSettings(store, deck) {
  const o = store.options(deck);
  const set = (changed) => store.setOptions(deck, changed);
  const canTurn = deck.cards.some((c) => !c.gaps);
  // Which language each side is in: found by its letters when there is a voice for them, or picked.
  const sample = (side) => deck.cards.slice(0, 50).map((c) => languageOf(c[side], deck.script, language())).find(Boolean);
  const voices = el('div');
  const drawVoices = () => {
    const all = spoken();
    if (!all.length) return voices.replaceChildren(el('p', { class: 'note' }, t('This device has no voices to read cards aloud.')));
    const names = all.map((code) => [code, languageName(code)]).sort((a, b) => a[1].localeCompare(b[1]));
    const pick = (label, side) => {
      const found = sample(side);
      const auto = found && canSay(found) ? t('Automatic: {language}', { language: languageName(found.split('-')[0]) }) : t('Automatic: not read');
      const now = store.options(deck)[side];
      return select(label, [['auto', auto], ['', t('Not read')], ...names, ...(now && now !== 'auto' && !all.includes(now) ? [[now, languageName(now)]] : [])], now, (v) => set({ [side]: v }));
    };
    return voices.replaceChildren(
      select(t('Read aloud by itself'), [['', t('Off')], ['answer', t('The answer')], ['both', t('Question and answer')]], store.options(deck).aloud, (v) => set({ aloud: v })),
      pick(t('Language of the fronts'), 'front'),
      pick(t('Language of the backs'), 'back'),
    );
  };
  drawVoices();
  const deaf = onVoices(drawVoices);
  return dialog({
    title: t('How to study this deck'),
    body: [
      choose(
        t('Answer by'),
        'ask',
        [
          ['show', t('Thinking of it'), t('Then show the answer and say how well you knew it')],
          ['choose', t('Choosing from four')],
          ['type', t('Typing it')],
          ['grow', t('Choosing first, typing later'), t('Typed once a card is learnt')],
        ],
        o.ask,
        (v) => set({ ask: v }),
      ),
      canTurn &&
        choose(
          t('Ask'),
          'way',
          [
            ['written', t('As the cards are written'), t('Front first; “:::” cards both ways')],
            ['back', t('Back first')],
            ['both', t('Every card both ways')],
          ],
          o.way,
          (v) => set({ way: v }),
        ),
      el(
        'div',
        null,
        select(t('New cards a day'), [[null, t('No own limit')], ...withNow(LIMITS, o.fresh).map((n) => [n, n ? tn(n, 'Up to {n}', 'Up to {n}') : t('None')])], o.fresh, (v) => set({ fresh: v })),
        select(t('Order of new cards'), [['note', t('As in the note')], ['mixed', t('Mixed')]], o.order, (v) => set({ order: v })),
        voices,
      ),
    ].filter(Boolean),
    actions: close(),
    wide: true,
  }).finally(deaf);
}

/** The settings for all decks. */
export function allSettings(store) {
  return dialog({
    title: t('Study settings'),
    body: [
      el(
        'div',
        null,
        select(t('New cards a day'), withNow([...LIMITS, NO_LIMIT], store.newPerDay).map((n) => [n, n === 0 ? t('None') : n >= NO_LIMIT ? t('No limit') : String(n)]), store.newPerDay, (n) => store.setNewPerDay(n), {
          hint: t('In all decks together'),
        }),
        select(t('Cards to remember'), withNow(SHARES, store.keep).map((n) => [n, percent(n)]), store.keep, (n) => store.setKeep(n), {
          hint: t('More means knowing them better, and being asked more often'),
        }),
      ),
    ],
    actions: close(),
  });
}
