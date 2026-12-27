// The view of one deck, or of one topic in it: how far it is, its topics, and its cards to look through and change.
import { addCards } from './cards.js';
import { openCard } from './cardform.js';
import { createCardList, groups } from './cardlist.js';
import { el, icon, outlined } from './dom.js';
import { cardsForm } from './form.js';
import { chip, iconButton, meter, spinner, todo } from './parts.js';
import { bar } from './notes-sdk.js';
import { deckSettings } from './settings.js';
import { openMenu, snack } from './ui.js';
import { list, noneLeft, t, tn, trouble } from './words.js';

const FEW_TOPICS = 8;
const MORE = 10; // new cards on top of today's

const drafts = new Map(); // deck id -> what was typed in its form when the person went elsewhere

/** ctx: what app.js gives its views; id: the deck; topic: one of its topics, or undefined for all of it. */
export function createDeck(ctx, { id, topic }) {
  const { store } = ctx;
  let allTopics = false;
  let form = null;
  let reading = null;
  let failed = null;
  let left = false;
  const parts = { head: el('div'), summary: el('div'), topics: el('div'), tools: el('div'), form: el('div'), empty: el('div') };
  const deck = () => store.get(id);
  const name = () => deck()?.title || t('Untitled');
  const mine = () => (topic === undefined ? deck().asks : groups(deck()).topics.get(topic) || []);
  const fill = (part, ...nodes) => part.replaceChildren(...nodes.flat().filter(Boolean));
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
    fill(parts.head, head(d));
    if (!d.asks || !d.doc.value) {
      if (!failed) read(d);
      return fill(parts.summary, failed ? el('div', { class: 'message' }, el('p', null, trouble(failed, t("Couldn't open the cards. Try again."))), el('button', { class: 'button primary', type: 'button', onclick: () => ((failed = null), draw()) }, t('Try again'))) : el('div', { class: 'skeleton summary-skeleton' }));
    }
    fill(parts.summary, d.cards.length > 0 && summary(d));
    fill(parts.topics, topic === undefined && d.topics.length > 0 && topics(d));
    fill(parts.tools, tools(d));
    if (parts.form.firstChild !== (form?.node || null)) fill(parts.form, form?.node);
    fill(parts.empty, !d.cards.length && !form && el('div', { class: 'message' }, el('h2', null, t('No cards yet')), el('p', null, canWrite() ? t('Add them here, or write one on each line of the Flashcards block in the note.') : t('This note has no cards.'))));
    cards.draw();
    return undefined;
  }

  const back = () => ctx.go(topic === undefined ? { name: 'home' } : { name: 'deck', id }, -1);
  const title = () => (topic === undefined ? name() : (topic ?? t('Other cards')));
  const buttons = (d) => [
    { id: 'note', icon: 'note', label: t('Open note'), onPress: () => ctx.openNote(id) },
    d?.asks && d.cards.length > 0 && { id: 'settings', icon: 'settings', label: t('How to study this deck'), onPress: () => deckSettings(store, d) },
  ];
  // (All of it is in the app bar where there is one. The heading stays, for people who hear the page.)
  const head = (d) =>
    bar.here
      ? el('h1', { class: 'sr', tabIndex: -1 }, title())
      : el(
          'header',
          { class: 'head' },
          iconButton('back', t('Back'), back, { 'data-key': 'back' }),
          el('div', { class: 'head-text' }, topic !== undefined && el('p', null, name()), el('h1', { tabIndex: -1 }, title())),
          buttons(d).filter(Boolean).map((b) => iconButton(b.icon, b.label, b.onPress, { 'data-key': b.id })),
        );

  // ---- How far it is ----

  function summary(d) {
    const asked = mine();
    const c = store.countsOf(d, asked);
    const fresh = Math.min(c.fresh, store.freshFor(d));
    const something = c.due + fresh > 0;
    const only = topic === undefined ? null : new Set(asked.map((a) => a.id));
    const more = something ? 0 : Math.min(MORE, c.fresh);
    const button = (key, look, label, extra) =>
      el('button', { class: `button ${look}`, type: 'button', 'data-key': key, disabled: !!ctx.opening, onclick: () => ctx.begin([d], key, { only, ...extra }) }, ctx.opening === key ? spinner() : look === 'primary' && icon('play'), label);
    const facts = [c.learnt && t('{n} learnt', { n: c.learnt }), c.learning && t('{n} being learnt', { n: c.learning }), c.fresh && t('{n} new', { n: c.fresh }), c.hard && t('{n} difficult', { n: c.hard }), c.aside && t('{n} set aside', { n: c.aside })];
    return el(
      'section',
      { class: 'summary' },
      el('div', { class: 'summary-text' }, el('p', { class: 'big' }, tn(c.total + c.aside, '{n} card', '{n} cards')), el('p', null, list(facts))),
      meter(c),
      el('div', { class: 'deck-foot' }, el('div', { class: 'chips' }, todo(c, fresh, c.total ? noneLeft(store.newPerDay) : t('All set aside'))), el('div', { class: 'buttons' }, c.total > 0 && (something ? button('study', 'primary', t('Study')) : [button('practise', more ? 'text' : 'tonal', t('Practise')), more > 0 && button('more', 'tonal', tn(more, 'Learn {n} more', 'Learn {n} more'), { extra: more })]))),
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
              el('span', { class: 'topic-count' }, c.due > 0 && chip(tn(c.due, '{n} due', '{n} due'), 'due'), el('span', null, `${c.learnt}/${c.total}`)),
              meter(c),
            ),
          );
        }),
      ),
      fold && el('button', { class: 'button text', type: 'button', 'data-key': 'topics', onclick: () => ((allTopics = true), ctx.draw()) }, tn(all.length, 'Show all {n} topics', 'Show all {n} topics')),
    ];
  }

  // ---- The cards ----

  function tools(d) {
    return el(
      'header',
      { class: 'toolbar' },
      el('h2', null, t('Cards')),
      d.cards.length > 0 && iconButton('more', t('With these cards'), (e) => openBulk(e.currentTarget), { 'data-key': 'bulk', 'aria-haspopup': 'menu' }),
      canWrite() && !form && el('button', { class: 'button tonal', type: 'button', 'data-key': 'add', onclick: openForm }, icon('add'), t('Add cards')),
    );
  }

  /** What can be done with all the cards that show, so a topic or a search can be set aside at once. */
  function openBulk(anchor) {
    const d = deck();
    const states = cards.shown.map((a) => [a, store.know(d, a.id).state]);
    const of = (...s) => states.filter(([, x]) => s.includes(x)).map(([a]) => a);
    const [asked, aside, open, begun] = [of('new', 'due', 'learning', 'learnt'), of('aside'), of('new', 'learning', 'due'), of('due', 'learning', 'learnt')];
    const unknown = open.filter((a) => store.know(d, a.id).card?.state !== 2);
    const act = (what, how, icon_, label, text) => what.length > 0 && { icon: icon_, label, hint: String(what.length), onPick: () => snack(text, store.mark(d, what, how)) };
    if (!states.length) return snack(t('No cards found'));
    return openMenu(
      anchor,
      [
        asked.length > 0 && { icon: 'play', label: t('Practise them'), hint: String(asked.length), onPick: () => ctx.begin([d], 'bulk', { only: new Set(asked.map((a) => a.id)), practice: true }) },
        act(unknown, 'known', 'known', t('I know them already'), t('Asked again in a month or more')),
        act(asked, 'aside', 'aside', t('Set them aside'), t('Set aside, not asked any more')),
        act(aside, 'back', 'play', t('Ask them again'), t('Asked again from now on')),
        act(begun, 'over', 'over', t('Start them over'), t('These cards are new again')),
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
    bar: () => ({ title: title(), subtitle: topic === undefined ? '' : name(), depth: topic === undefined ? 1 : 2, actions: outlined(buttons(deck())) }),
    leave() {
      left = true;
      cards.stop();
      keepDraft(form && !form.saving ? form.text : '');
    },
  };
}
