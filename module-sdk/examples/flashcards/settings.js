// How the person studies: a deck's own settings, and those for all of them. Each change is kept at once.
import { choices, compareText, dialog, el, language, num, percent, select, t, tn } from 'notes-kit';
import './dialogs.css';
import { canSay, languageOf, onVoices, spoken } from './speech.js';
import { languageName } from './words.js';

const LIMITS = [0, 5, 10, 15, 20, 30, 50, 100];
const NO_LIMIT = 9999;
const SHARES = [0.8, 0.85, 0.9, 0.93, 0.95];

const withNow = (list, value) => (value == null || list.includes(value) ? list : [...list, value].sort((a, b) => a - b));
const close = () => [{ label: t('Done'), value: null, primary: true }];

/** A list to pick from, with what it is for beside it. */
const pick = (label, options, value, onPick, hint) =>
  el('div', { class: 'setting' }, el('div', { class: 'setting-text' }, el('span', null, label), hint && el('small', null, hint)), select(label, options, value, onPick).el);
/** Round buttons, with what they are for above them. */
const choose = (label, options, value, onPick) => el('div', null, el('p', { class: 'setting-name', 'aria-hidden': 'true' }, label), choices(label, options, value, onPick).el);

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
    const names = all.map((code) => ({ value: code, label: languageName(code) })).sort((a, b) => compareText(a.label, b.label));
    const side = (label, key) => {
      const found = sample(key);
      const auto = found && canSay(found) ? t('Automatic: {language}', { language: languageName(found.split('-')[0]) }) : t('Automatic: not read');
      const now = store.options(deck)[key];
      const gone = now && now !== 'auto' && !all.includes(now) && { value: now, label: languageName(now) };
      return pick(label, [{ value: 'auto', label: auto }, { value: '', label: t('Not read') }, ...names, gone].filter(Boolean), now, (v) => set({ [key]: v }));
    };
    return voices.replaceChildren(
      pick(
        t('Read aloud by itself'),
        [
          { value: '', label: t('Off') },
          { value: 'answer', label: t('The answer') },
          { value: 'both', label: t('Question and answer') },
        ],
        store.options(deck).aloud,
        (v) => set({ aloud: v }),
      ),
      side(t('Language of the fronts'), 'front'),
      side(t('Language of the backs'), 'back'),
    );
  };
  drawVoices();
  const deaf = onVoices(drawVoices);
  return dialog({
    title: t('How to study this deck'),
    body: [
      choose(
        t('Answer by'),
        [
          { value: 'show', label: t('Thinking of it'), hint: t('Then show the answer and say how well you knew it') },
          { value: 'choose', label: t('Choosing from four') },
          { value: 'type', label: t('Typing it') },
          { value: 'grow', label: t('Choosing first, typing later'), hint: t('Typed once a card is learnt') },
        ],
        o.ask,
        (v) => set({ ask: v }),
      ),
      canTurn &&
        choose(
          t('Ask'),
          [
            { value: 'written', label: t('As the cards are written'), hint: t('Front first; “:::” cards both ways') },
            { value: 'back', label: t('Back first') },
            { value: 'both', label: t('Every card both ways') },
          ],
          o.way,
          (v) => set({ way: v }),
        ),
      el(
        'div',
        null,
        pick(t('New cards a day'), [{ value: null, label: t('No own limit') }, ...withNow(LIMITS, o.fresh).map((n) => ({ value: n, label: n ? tn(n, 'Up to {n}', 'Up to {n}') : t('None') }))], o.fresh, (v) => set({ fresh: v })),
        pick(
          t('Order of new cards'),
          [
            { value: 'note', label: t('As in the note') },
            { value: 'mixed', label: t('Mixed') },
          ],
          o.order,
          (v) => set({ order: v }),
        ),
        voices,
      ),
    ],
    actions: close(),
    name: 'wide',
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
        pick(
          t('New cards a day'),
          withNow([...LIMITS, NO_LIMIT], store.newPerDay).map((n) => ({ value: n, label: n === 0 ? t('None') : n >= NO_LIMIT ? t('No limit') : num(n) })),
          store.newPerDay,
          store.setNewPerDay,
          t('In all decks together'),
        ),
        pick(t('Cards to remember'), withNow(SHARES, store.keep).map((n) => ({ value: n, label: percent(n) })), store.keep, store.setKeep, t('More means knowing them better, and being asked more often')),
      ),
    ],
    actions: close(),
  });
}
