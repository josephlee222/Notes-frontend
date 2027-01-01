// The first view of the page: what is due today, the week so far, and the decks.
import { button, dateText, el, icon, num, place, t, titleOf, tn } from 'notes-kit';
import ADD from 'notes-kit/icons/Add';
import CHART from 'notes-kit/icons/BarChart';
import NEXT from 'notes-kit/icons/ChevronRight';
import PLAY from 'notes-kit/icons/PlayArrowOutlined';
import SETTINGS from 'notes-kit/icons/Tune';
import { notes, ui } from 'notes-sdk';
import { deckText } from './cards.js';
import { streak } from './decks.js';
import { cardsForm, example } from './form.js';
import { dayOf, dayStart } from './fsrs.js';
import { dueAndNew, meter, now, ownButtons, spinner, todo } from './parts.js';
import { allSettings } from './settings.js';
import { list, noneLeft, relative, trouble } from './words.js';

/** ctx: what index.js gives its views. Returns { node, draw(), bar() }: bar() is what is in the app bar (bar.set in the SDK). */
export function createHome(ctx) {
  const { store } = ctx;
  let form = null; // the new deck's form while it is open
  const seen = new Set(); // decks that were drawn already: only new ones move in
  // (Parts of their own, so drawing one again doesn't disturb a form being typed in.)
  const parts = { today: el('div'), toolbar: el('div'), form: el('div'), decks: el('div') };
  const node = el('div', { class: 'view home' }, Object.values(parts));

  function draw() {
    const decks = store.list();
    if (ctx.failed && !ctx.loaded) {
      place(parts.today, [message(t("Couldn't load your cards."), trouble(ctx.failed, t('Check the connection and try again.')), button(t('Try again'), { class: 'primary', onclick: ctx.load }))]);
      for (const p of [parts.toolbar, parts.decks]) place(p, []);
      return;
    }
    place(parts.today, [today(decks)]);
    place(parts.toolbar, [ctx.loaded && decks.length > 0 && toolbar()]);
    place(parts.form, [form?.node]);
    place(parts.decks, [decks.length ? el('ul', { class: 'decks' }, decks.map(deckCard)) : ctx.loaded ? firstDeck() : skeletons()]);
  }

  // (Moves in when it first appears, not every time it is drawn.)
  const messageClass = () => `message${node.querySelector('.message') ? '' : ' in'}`;
  const message = (title, text, ...more) => el('section', { class: messageClass() }, el('h2', null, title), el('p', null, text), ...more);
  const skeletons = () => el('ul', { class: 'decks', 'aria-hidden': 'true' }, [0, 1, 2].map(() => el('li', { class: 'skeleton deck-skeleton' })));

  /** What is due, and the week so far. */
  function today(decks) {
    const ready = decks.filter((d) => d.state === 'ready');
    const { due, fresh, next } = store.ready(ready);
    const wait = !ctx.loaded && !(due + fresh);
    const title = wait
      ? el('span', { class: 'skeleton line' })
      : due + fresh
        ? tn(due + fresh, '{n} card to study', '{n} cards to study')
        : decks.length
          ? t('All done for today')
          : t('Learn with flashcards');
    const text = wait
      ? el('span', { class: 'skeleton line short' })
      : due + fresh
        ? list(dueAndNew(due, fresh))
        : next
          ? t('Next cards {when}', { when: relative(next, now()) })
          : decks.length
            ? ''
            : t('Write cards in any note and study them here.');
    return el(
      'section',
      { class: 'today' },
      el('div', { class: 'today-text' }, el('h1', { tabIndex: -1 }, title), el('p', null, text)),
      due + fresh > 0 &&
        el(
          'button',
          { class: 'button primary big', type: 'button', 'data-key': 'all', disabled: !!ctx.opening, onclick: () => ctx.begin(store.list().filter((d) => d.state === 'ready'), 'all') },
          ctx.opening === 'all' ? spinner() : icon(PLAY),
          t('Study now'),
        ),
      week(),
    );
  }

  /** The last seven days, and how many in a row; opens the statistics. */
  function week() {
    const at = now();
    const row = streak(store.days, at);
    if (!Object.keys(store.days).length) return null;
    const days = Array.from({ length: 7 }, (_, i) => dayStart(at, i - 6) + 3600);
    return el(
      'button',
      { class: 'week', type: 'button', 'data-key': 'week', title: t('Statistics'), onclick: () => ctx.go({ name: 'stats' }) },
      el('span', { class: 'week-days', 'aria-hidden': 'true' }, days.map((d, i) => el('span', { class: `${store.days[dayOf(d)] ? 'on' : ''}${i === 6 ? ' now' : ''}` }, dateText(d * 1000, { weekday: 'narrow' })))),
      el('span', { class: 'week-text' }, row ? tn(row, '{n} day in a row', '{n} days in a row') : t('Study today to start a new row')),
    );
  }

  const actions = () =>
    ctx.loaded && store.list().length > 0
      ? [
          { id: 'stats', icon: CHART, label: t('Statistics'), onPress: () => ctx.go({ name: 'stats' }) },
          { id: 'settings', icon: SETTINGS, label: t('Study settings'), onPress: () => allSettings(store) },
        ]
      : [];
  const newDeck = (look) => button(t('New deck'), { icon: ADD, class: look, 'data-key': 'new', onclick: openForm });
  const toolbar = () => el('header', { class: 'toolbar' }, el('h2', null, t('Decks')), ownButtons(actions()), !form && newDeck('tonal'));

  function deckCard(deck) {
    const c = store.counts(deck);
    const fresh = Math.min(c.fresh, store.freshFor(deck));
    const isNew = !seen.has(deck.id);
    seen.add(deck.id);
    const title = titleOf(deck);
    const box = (...rest) =>
      el(
        'li',
        { class: `deck${isNew ? ' in' : ''}`, 'data-deck': deck.id },
        // (The whole card opens the deck; the button's box is spread over it.)
        el('h3', { class: deck.title ? '' : 'untitled' }, el('button', { class: 'cover', type: 'button', 'data-key': `deck ${deck.id}`, onclick: () => ctx.go({ name: 'deck', id: deck.id }) }, title), icon(NEXT)),
        ...rest,
      );
    if (deck.state === 'loading') return box(el('span', { class: 'skeleton line short' }));
    if (deck.state === 'failed') return box(el('p', { class: 'deck-text' }, trouble(deck.error, t("Couldn't read this note. Trying again…"))));
    if (!c.total && !c.aside) return box(el('p', { class: 'deck-text' }, t('No cards yet')));
    const something = c.due + fresh > 0;
    const key = `study ${deck.id}`;
    return box(
      el('p', { class: 'deck-text' }, list([tn(c.total + c.aside, '{n} card', '{n} cards'), c.learnt && t('{n} learnt', { n: num(c.learnt) })])),
      meter(c),
      el(
        'div',
        { class: 'deck-foot' },
        el('div', { class: 'chips' }, todo(c, fresh, c.total ? noneLeft(store.newPerDay) : t('All set aside'))),
        c.total > 0 &&
          el(
            'button',
            { class: `button ${something ? 'tonal' : 'text'}`, type: 'button', 'data-key': key, disabled: !!ctx.opening, 'aria-label': something ? t('Study {title}', { title }) : t('Practise {title}', { title }), onclick: () => ctx.begin([deck], key) },
            ctx.opening === key && spinner(),
            something ? t('Study') : t('Practise'),
          ),
      ),
    );
  }

  function firstDeck() {
    if (form) return null;
    return el(
      'section',
      { class: messageClass() },
      el('pre', { class: 'example', 'aria-hidden': 'true' }, example()),
      el('p', null, t('Every line is a card. With three colons it is asked both ways. You can also add a Flashcards block to a note you have: in the editor, choose Insert.')),
      newDeck('primary'),
    );
  }

  function openForm() {
    const close = () => {
      form = null;
      draw();
      node.querySelector('[data-key="new"]')?.focus();
    };
    form = cardsForm({
      title: t('New deck'),
      named: true,
      action: t('Create'),
      onClose: close,
      async save({ name, ...made }) {
        try {
          const note = await notes.create({ title: name || t('Flashcards'), content: deckText(made) });
          form = null;
          await ctx.load();
          if (!made.cards.length) ui.openNote(note.id);
          return true;
        } catch (err) {
          ui.toast(trouble(err, t("Couldn't create the deck. Try again.")));
          return false;
        }
      },
    });
    draw();
    form.focus();
  }

  return { node, draw, bar: () => ({ title: t('Flashcards'), actions: actions() }) };
}
