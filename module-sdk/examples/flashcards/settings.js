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
    if (!all.length) return voices.replaceChildren(el('p', { class: 'note' }, t('No text-to-speech voices on this device')));
    const names = all.map((code) => ({ value: code, label: languageName(code) })).sort((a, b) => compareText(a.label, b.label));
    const side = (label, key) => {
      const found = sample(key);
      const auto = found && canSay(found) ? t('Automatic: {language}', { language: languageName(found.split('-')[0]) }) : t("Automatic: don't read aloud");
      const now = store.options(deck)[key];
      const gone = now && now !== 'auto' && !all.includes(now) && { value: now, label: languageName(now) };
      return pick(label, [{ value: 'auto', label: auto }, { value: '', label: t("Don't read aloud") }, ...names, gone].filter(Boolean), now, (v) => set({ [key]: v }));
    };
    return voices.replaceChildren(
      pick(
        t('Read aloud automatically'),
        [
          { value: '', label: t('Off') },
          { value: 'answer', label: t('Answer') },
          { value: 'both', label: t('Question and answer') },
        ],
        store.options(deck).aloud,
        (v) => set({ aloud: v }),
      ),
      side(t('Front language'), 'front'),
      side(t('Back language'), 'back'),
    );
  };
  drawVoices();
  const deaf = onVoices(drawVoices);
  return dialog({
    title: t('Deck settings'),
    body: [
      choose(
        t('Answer method'),
        [
          { value: 'show', label: t('Self-rated'), hint: t('Show the answer, then rate your recall') },
          { value: 'choose', label: t('Multiple choice') },
          { value: 'type', label: t('Typing') },
          { value: 'grow', label: t('Multiple choice, then typing'), hint: t('Typing for learnt cards') },
        ],
        o.ask,
        (v) => set({ ask: v }),
      ),
      canTurn &&
        choose(
          t('Direction'),
          [
            { value: 'written', label: t('As written'), hint: t('Front first; “:::” cards both ways') },
            { value: 'back', label: t('Back first') },
            { value: 'both', label: t('Both ways') },
          ],
          o.way,
          (v) => set({ way: v }),
        ),
      el(
        'div',
        null,
        pick(t('New cards per day'), [{ value: null, label: t('No deck limit') }, ...withNow(LIMITS, o.fresh).map((n) => ({ value: n, label: n ? tn(n, 'Up to {n}', 'Up to {n}') : t('None') }))], o.fresh, (v) => set({ fresh: v })),
        pick(
          t('New card order'),
          [
            { value: 'note', label: t('Note order') },
            { value: 'mixed', label: t('Random') },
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
          t('New cards per day'),
          withNow([...LIMITS, NO_LIMIT], store.newPerDay).map((n) => ({ value: n, label: n === 0 ? t('None') : n >= NO_LIMIT ? t('No limit') : num(n) })),
          store.newPerDay,
          store.setNewPerDay,
          t('Total for all decks'),
        ),
        pick(t('Target retention'), withNow(SHARES, store.keep).map((n) => ({ value: n, label: percent(n) })), store.keep, store.setKeep, t('Higher values mean more reviews')),
      ),
    ],
    actions: close(),
  });
}
