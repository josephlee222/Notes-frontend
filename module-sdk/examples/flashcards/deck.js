// The view of one deck, or of one topic in it: how far it is, its topics, and its cards to look through and change.
import { button, el, icon, num, openMenu, place, snack, t, titleOf, tn } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import KNOWN from 'notes-kit/icons/DoneAll';
import MORE from 'notes-kit/icons/MoreVert';
import OPEN from 'notes-kit/icons/OpenInNew';
import ASIDE from 'notes-kit/icons/PauseCircleOutlined';
import PLAY from 'notes-kit/icons/PlayArrowOutlined';
import OVER from 'notes-kit/icons/Replay';
import SETTINGS from 'notes-kit/icons/Tune';
import { addCards } from './cards.js';
import { openCard } from './cardform.js';
import { createCardList, groups } from './cardlist.js';
import './deck.css';
import { cardsForm } from './form.js';
import { chip, heading, meter, spinner, todo } from './parts.js';
import { deckSettings } from './settings.js';
import { list, noneLeft, trouble } from './words.js';

const FEW_TOPICS = 8;
const MOST_MORE = 10; // new cards on top of today's

const drafts = new Map(); // deck id -> what was typed in its form when the person went elsewhere

/** ctx: what index.js gives its views; id: the deck; topic: one of its topics, or undefined for all of it. */
export function createDeck(ctx, { id, topic }) {
  const { store } = ctx;
  let allTopics = false;
  let form = null;
  let reading = null;
  let failed = null;
  let left = false;
  const parts = { head: el('div'), summary: el('div'), topics: el('div'), tools: el('div'), form: el('div'), empty: el('div') };
  const deck = () => store.get(id);
  const name = () => titleOf(deck() || {});
  const mine = () => (topic === undefined ? deck().asks : groups(deck()).topics.get(topic) || []);
  const canWrite = () => deck().note.permission !== 'view';
  const cards = createCardList({ store, deck, topic, onOpen: (card) => openCard({ store, deck: deck(), card, canWrite: canWrite() }) });
  const node = el('div', { class: 'view deck-view' }, Object.values(parts), cards.node);

  /** Read the note's cards. (From then on store.load() keeps them up to date.) */
  function read(d) {
    reading ||= store.open([d]).then(
      () => (failed = null),
      (e) => (failed = e),
    ).then(() => {
      reading = null;
      ctx.draw();
    });
  }

  function draw() {
    if (left) return undefined;
    const d = deck();
    if (!d) return ctx.loaded ? ctx.go({ name: 'home' }, -1) : undefined;
    // (A topic goes when its heading is written another way: then the whole deck.)
    if (d.asks && topic !== undefined && !d.topics.includes(topic)) return ctx.go({ name: 'deck', id }, -1, { byItself: true });
    place(parts.head, [heading(title(), { over: topic !== undefined && name(), back, actions: actions(d) })]);
    if (!d.asks || !d.doc.value) {
      if (!failed) read(d);
      const again = () => {
        failed = null;
        draw();
      };
      return place(parts.summary, [failed ? el('div', { class: 'message' }, el('p', null, trouble(failed, t("Couldn't open the cards. Try again."))), button(t('Try again'), { class: 'primary', onclick: again })) : el('div', { class: 'skeleton summary-skeleton' })]);
    }
    place(parts.summary, [d.cards.length > 0 && summary(d)]);
    place(parts.topics, topic === undefined && d.topics.length ? topics(d) : []);
    place(parts.tools, [tools(d)]);
    place(parts.form, [form?.node]);
    place(parts.empty, [!d.cards.length && !form && el('div', { class: 'message' }, el('h2', null, t('No cards yet')), el('p', null, canWrite() ? t('Add them here, or write one on each line of the Flashcards block in the note.') : t('This note has no cards.')))]);
    cards.draw();
    return undefined;
  }

  const back = () => ctx.go(topic === undefined ? { name: 'home' } : { name: 'deck', id }, -1);
  const title = () => (topic === undefined ? name() : (topic ?? t('Other cards')));
  const actions = (d) => [
    { id: 'note', icon: OPEN, label: t('Open note'), onPress: () => ctx.openNote(id) },
    d?.asks && d.cards.length > 0 && { id: 'settings', icon: SETTINGS, label: t('How to study this deck'), onPress: () => deckSettings(store, d) },
  ];

  // ---- How far it is ----

  function summary(d) {
    const asked = mine();
    const c = store.countsOf(d, asked);
    const fresh = Math.min(c.fresh, store.freshFor(d));
    const something = c.due + fresh > 0;
    const only = topic === undefined ? null : new Set(asked.map((a) => a.id));
    const more = something ? 0 : Math.min(MOST_MORE, c.fresh);
    const study = (key, look, label, extra) =>
      el('button', { class: `button ${look}`, type: 'button', 'data-key': key, disabled: !!ctx.opening, onclick: () => ctx.begin([d], key, { only, ...extra }) }, ctx.opening === key ? spinner() : look === 'primary' && icon(PLAY), label);
    const facts = [
      c.learnt && t('{n} learnt', { n: num(c.learnt) }),
      c.learning && t('{n} being learnt', { n: num(c.learning) }),
      c.fresh && t('{n} new', { n: num(c.fresh) }),
      c.hard && t('{n} difficult', { n: num(c.hard) }),
      c.aside && t('{n} set aside', { n: num(c.aside) }),
    ];
    return el(
      'section',
      { class: 'summary' },
      el('div', { class: 'summary-text' }, el('p', { class: 'big' }, tn(c.total + c.aside, '{n} card', '{n} cards')), el('p', null, list(facts))),
      meter(c),
      el(
        'div',
        { class: 'deck-foot' },
        el('div', { class: 'chips' }, todo(c, fresh, c.total ? noneLeft(store.newPerDay) : t('All set aside'))),
        el('div', { class: 'buttons' }, c.total > 0 && (something ? study('study', 'primary', t('Study')) : [study('practise', more ? 'text' : 'tonal', t('Practise')), more > 0 && study('more', 'tonal', tn(more, 'Learn {n} more', 'Learn {n} more'), { extra: more })])),
      ),
    );
  }

  function topics(d) {
    const all = [...groups(d).topics];
    const fold = !allTopics && all.length > FEW_TOPICS + 2;
    return [
      el('header', { class: 'toolbar' }, el('h2', null, t('Topics'))),
      el(
        'ul',
        { class: 'topics' },
        (fold ? all.slice(0, FEW_TOPICS) : all).map(([key, asked]) => {
          const c = store.countsOf(d, asked);
          return el(
            'li',
            null,
            el(
              'button',
              { type: 'button', class: 'topic', 'data-key': `topic ${key ?? ''}`, onclick: () => ctx.go({ name: 'deck', id, topic: key }) },
              el('span', { class: 'topic-name' }, key ?? t('Other cards')),
              el('span', { class: 'topic-count' }, c.due > 0 && chip(tn(c.due, '{n} due', '{n} due'), 'due'), el('span', null, `${num(c.learnt)}/${num(c.total)}`)),
              meter(c),
            ),
          );
        }),
      ),
      fold && button(tn(all.length, 'Show all {n} topics', 'Show all {n} topics'), { class: 'text', 'data-key': 'topics', onclick: () => ((allTopics = true), ctx.draw()) }),
    ];
  }

  // ---- The cards ----

  function tools(d) {
    return el(
      'header',
      { class: 'toolbar' },
      el('h2', null, t('Cards')),
      d.cards.length > 0 && button(t('With these cards'), { icon: MORE, round: true, 'data-key': 'bulk', 'aria-haspopup': 'menu', onclick: (e) => openBulk(e.currentTarget) }),
      canWrite() && !form && button(t('Add cards'), { icon: ADD, class: 'tonal', 'data-key': 'add', onclick: openForm }),
    );
  }

  /** What can be done with all the cards that show, so a topic or a search can be set aside at once. */
  function openBulk(anchor) {
    const d = deck();
    const states = cards.shown.map((a) => [a, store.know(d, a.id).state]);
    const of = (...s) => states.filter(([, x]) => s.includes(x)).map(([a]) => a);
    const [asked, aside, open, begun] = [of('new', 'due', 'learning', 'learnt'), of('aside'), of('new', 'learning', 'due'), of('due', 'learning', 'learnt')];
    const unknown = open.filter((a) => store.know(d, a.id).card?.state !== 2);
    const act = (what, how, path, label, text) => what.length > 0 && { icon: path, label, hint: num(what.length), onPick: () => snack(text, { undo: store.mark(d, what, how) }) };
    if (!states.length) return snack(t('No cards found'));
    return openMenu(
      anchor,
      [
        asked.length > 0 && { icon: PLAY, label: t('Practise them'), hint: num(asked.length), onPick: () => ctx.begin([d], 'bulk', { only: new Set(asked.map((a) => a.id)), practice: true }) },
        act(unknown, 'known', KNOWN, t('I know them already'), t('Asked again in a month or more')),
        act(asked, 'aside', ASIDE, t('Set them aside'), t('Set aside, not asked any more')),
        act(aside, 'back', PLAY, t('Ask them again'), t('Asked again from now on')),
        act(begun, 'over', OVER, t('Start them over'), t('These cards are new again')),
      ],
      { label: t('With these cards') },
    );
  }

  function makeForm(start) {
    const close = () => {
      form = null;
      draw();
      node.querySelector('[data-key="add"]')?.focus();
    };
    return cardsForm({
      title: t('Add cards'),
      action: t('Add'),
      start,
      onClose: close,
      async save({ cards: made, odd }) {
        try {
          if (made.length) await store.write(deck(), (content) => addCards(content, made, topic));
          // (What isn't a card yet stays in the form.)
          if (odd.length) return odd.join('\n');
          close();
          snack(tn(made.length, 'Added {n} card', 'Added {n} cards'));
          return true;
        } catch (e) {
          if (left && form) keepDraft([form.text, drafts.get(id)].filter(Boolean).join('\n'));
          snack(trouble(e, t("Couldn't add the card. Try again.")));
          return false;
        }
      },
    });
  }
  function openForm() {
    form = makeForm();
    draw();
    form.focus();
  }
  const keepDraft = (text) => (text.trim() ? drafts.set(id, text) : drafts.delete(id));
  // (What was typed here before is still there.)
  if (drafts.has(id)) form = makeForm(drafts.get(id));

  return {
    node,
    draw,
    back,
    bar: () => ({ title: title(), subtitle: topic === undefined ? '' : name(), depth: topic === undefined ? 1 : 2, actions: actions(deck()) }),
    leave() {
      left = true;
      cards.stop();
      keepDraft(form && !form.saving ? form.text : '');
    },
  };
}
