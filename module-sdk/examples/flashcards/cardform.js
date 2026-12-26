// One card in a dialog: its text to change, how well it is known, and what else can be done with it. The deck page, the
// side panel and a sitting all open it.
import { addCards, sameCard } from './cards.js';
import { el, gapped, icon, rich } from './dom.js';
import { cardFields } from './fields.js';
import { recall, REVIEW } from './fsrs.js';
import { dialog, snack } from './ui.js';
import { list, percent, relative, t, tn, trouble } from './words.js';

const now = () => Date.now() / 1000;

/** What is known of a card, in words: state, when it comes back, how it went. */
function facts(store, deck, mine) {
  const rows = mine.map((ask) => {
    const { state, hard, card } = store.know(deck, ask.id);
    const at = now();
    const next = state === 'aside' ? t('Set aside') : !card ? t('New') : state === 'due' ? t('Due') : t('Next {when}', { when: relative(card.due, at) });
    const words = [
      next,
      card?.reps && tn(card.reps, 'asked once', 'asked {n} times'),
      card?.lapses && tn(card.lapses, 'forgotten once', 'forgotten {n} times'),
      card?.state === REVIEW && t('{share} likely you still know it', { share: percent(recall(Math.max(0, at - card.last) / 86400, card.s)) }),
    ];
    return el('p', { class: 'note' }, mine.length > 1 && !ask.want && el('span', { class: 'way' }, icon(ask.reverse ? 'back' : 'next')), ask.want && `${ask.want}: `, list(words), hard && [' · ', el('span', { class: 'hard' }, t('Difficult'))]);
  });
  return rows.length ? el('div', { class: 'facts' }, rows) : null;
}

/**
 * Open a card. canWrite: whether its text can be changed. Resolves with what was done: null for nothing, or
 * { map: Map(ask id -> the ask it is now, or null) } when its text changed, or { gone: [ask ids], undo } when it isn't
 * asked now, set aside or deleted. onUndo: what the message's Undo calls instead of undo(). typed and problem: what
 * couldn't be saved, to try again.
 */
export async function openCard({ store, deck, card, canWrite, onUndo = null, typed, problem = null }) {
  const at = deck.cards.findIndex((c) => sameCard(c, card)); // (read again since, maybe)
  const mine = deck.asks.filter((a) => a.pair === at);
  const states = mine.map((a) => store.know(deck, a.id).state);
  const aside = states.length > 0 && states.every((s) => s === 'aside');
  const fields = canWrite ? cardFields(card, { typed }) : null;
  let finish;
  const act = (name, label, value) => el('button', { class: 'button act', type: 'button', onclick: () => finish(value) }, icon(name), label);
  const picked = await dialog({
    title: canWrite ? t('Edit card') : t('Card'),
    body: [
      problem && el('p', { class: 'note problem', role: 'alert' }, problem),
      fields?.el || el('div', { class: 'reading' }, el('div', { class: 'rich' }, card.gaps ? gapped(card.front) : rich(card.front)), card.back && el('div', { class: 'rich back' }, rich(card.back))),
      facts(store, deck, mine),
      el(
        'div',
        { class: 'acts' },
        mine.length > 0 && (aside ? act('play', t('Ask again'), { mark: 'back', text: t('Asked again from now on') }) : act('aside', t('Set aside'), { mark: 'aside', text: t('Set aside, not asked any more') })),
        !aside && states.some((s) => s !== 'learnt') && act('known', t('I know this already'), { mark: 'known', text: t('Asked again in a month or more') }),
        states.some((s) => s !== 'new' && s !== 'aside') && act('over', t('Start over'), { mark: 'over', text: t('This card is new again') }),
        canWrite && act('delete', t('Delete'), { remove: true }),
      ),
    ].flat(),
    actions: canWrite
      ? [{ label: t('Cancel'), value: null }, { label: t('Save'), primary: true, value: () => fields.read() || void fields.miss() }]
      : [{ label: t('Close'), value: null }],
    made: (fn) => (finish = fn),
  });
  if (!picked) return null;
  if (picked.mark) {
    const undo = store.mark(deck, mine, picked.mark);
    snack(picked.text, onUndo || undo);
    return { gone: mine.map((a) => a.id), undo };
  }
  if (picked.remove) return erase({ store, deck, card, onUndo, gone: mine.map((a) => a.id) });
  if (sameCard(picked, card)) return null;
  try {
    const { map, there } = await store.edit(deck, card, picked);
    if (!there) snack(t('This card was changed elsewhere, so yours was added as a new one'));
    return { map };
  } catch (e) {
    // What was typed isn't lost: the dialog comes back with it.
    return openCard({ store, deck, card, canWrite, onUndo, typed: picked, problem: trouble(e, t("Couldn't change the card. Try again.")) });
  }
}

/** Take a card out of its note, with a way back. */
async function erase({ store, deck, card, onUndo, gone }) {
  try {
    const { map, before, there } = await store.edit(deck, card, null);
    if (!there) {
      snack(t('This card was changed or deleted elsewhere'));
      return { map };
    }
    const after = deck.text;
    const undo = async () => {
      try {
        await store.write(deck, (content) => (content === after ? before : addCards(content, [card], card.topic)));
        return true;
      } catch (e) {
        snack(trouble(e, t("Couldn't change the card. Try again.")));
        return false;
      }
    };
    snack(t('Card deleted'), onUndo || undo);
    return { map, gone, undo };
  } catch (e) {
    snack(trouble(e, t("Couldn't change the card. Try again.")));
    return null;
  }
}
