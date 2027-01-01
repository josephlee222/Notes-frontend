// The cards of a deck as a list, with a search and filters: the deck page has it, and the side panel.
import { el, icon, isEscape, num, place, t } from 'notes-kit';
import SEARCH from 'notes-kit/icons/Search';
import BOTH from 'notes-kit/icons/SwapHoriz';
import { plainText } from './answers.js';
import './cardlist.css';
import { REVIEW } from './fsrs.js';
import { hiragana, onlyReadings } from './kana.js';
import { chip, now } from './parts.js';
import { gapped, rich } from './rich.js';
import { relative } from './words.js';

const PAGE = 60; // rows drawn at a time
const FEW = 8; // so many cards are seen at a glance, without a search

const FILTERS = [
  ['all', () => t('All')],
  ['due', () => t('Due')],
  ['new', () => t('New')],
  ['learning', () => t('Learning')],
  ['learnt', () => t('Learnt')],
  ['hard', () => t('Difficult')],
  ['aside', () => t('Set aside')],
];

const search = (text) => hiragana(plainText(text).normalize('NFKC').toLowerCase());
/** What a search looks at: 漢字[かんじ] is found by the word and by its reading. */
const wordsOf = ({ front, back }) => [`${front}\n${back}`].flatMap((text) => (text.includes('[') ? [text, onlyReadings(text)] : [text])).map(search).join('\n');

// The cards and topics of a deck stay the same until it asks something else: worked out once.
const grouped = new WeakMap();
/** { cards: [[place in the note, its asks]], topics: Map(topic -> asks), words: Map(place -> what a search looks at) } */
export function groups(deck) {
  let g = grouped.get(deck.asks);
  if (!g) {
    const cards = new Map();
    const topics = new Map(deck.topics.map((topic) => [topic, []]));
    for (const ask of deck.asks) {
      if (!cards.has(ask.pair)) cards.set(ask.pair, []);
      cards.get(ask.pair).push(ask);
      topics.get(deck.cards[ask.pair].topic)?.push(ask);
    }
    const words = new Map([...cards.keys()].map((i) => [i, wordsOf(deck.cards[i])]));
    grouped.set(deck.asks, (g = { cards: [...cards].sort((a, b) => a[0] - b[0]), topics, words }));
  }
  return g;
}

/** The state of a card from those of the ways it is asked: what needs doing first. */
function stateOf(store, deck, mine) {
  const all = mine.map((a) => store.know(deck, a.id));
  const is = (s) => all.some((k) => k.state === s);
  const state = all.every((k) => k.state === 'aside') ? 'aside' : is('due') ? 'due' : is('learning') ? 'learning' : is('new') ? (is('learnt') ? 'learning' : 'new') : 'learnt';
  const next = Math.min(...all.filter((k) => k.card && k.state !== 'aside').map((k) => k.card.due));
  return { state, hard: all.some((k) => k.hard), learnt: state !== 'aside' && all.every((k) => k.card?.state === REVIEW), next };
}
const passes = (r, filter) => filter === 'all' || (filter === 'hard' ? r.hard : filter === 'learnt' ? r.learnt : r.state === filter);

/** Watch for a node to come close to the window's bottom edge. */
function watcher(fn) {
  const seen = (all) => all.some((s) => s.isIntersecting) && fn();
  try {
    return new IntersectionObserver(seen, { root: document, rootMargin: '800px' }); // (without a root, a frame has no margin)
  } catch {
    return new IntersectionObserver(seen);
  }
}

/**
 * store, and deck(): where the cards are (its asks read); topic: only those of one topic; onOpen(card): one was pressed.
 * Returns { node, draw, stop, shown }: shown are the asks of the cards that pass the filter and the search.
 */
export function createCardList({ store, deck, topic, onOpen }) {
  let filter = 'all';
  let rows = []; // all cards
  let found = []; // those that show
  let drawn = PAGE; // how many of them have a node
  let kept = new Map(); // what a row shows -> its node
  let before = null; // the cards of the last time, so new ones move in
  let changed = null; // { from: the asks before, fresh: cards that are new }

  const again = () => {
    drawn = PAGE;
    draw();
  };
  const clear = (e) => {
    if (!isEscape(e) || !field.value) return;
    e.stopPropagation();
    e.preventDefault();
    field.value = '';
    again();
  };
  const field = el('input', { type: 'search', placeholder: t('Search cards'), 'aria-label': t('Search cards'), enterkeyhint: 'search', autocomplete: 'off', spellcheck: 'false', oninput: again, onkeydown: clear });
  const box = el('div', { class: 'field search' }, icon(SEARCH), field);
  const filters = el('div', { class: 'filters', role: 'group', 'aria-label': t('Show') });
  const items = el('ul', { class: 'cards' });
  const none = el('p', { class: 'none', role: 'status' });
  const end = el('div', { class: 'last' });
  const node = el('div', { class: 'card-list' }, box, filters, none, items, end);
  const watch = watcher(() => {
    drawn += PAGE;
    fill();
  });

  function draw() {
    const d = deck();
    if (!d?.asks) return;
    const g = groups(d);
    const mine = topic === undefined ? null : new Set((g.topics.get(topic) || []).map((a) => a.pair));
    rows = g.cards.filter(([i]) => !mine || mine.has(i)).map(([i, asked]) => ({ i, asked, card: d.cards[i], ...stateOf(store, d, asked) }));
    if (changed?.from !== d.asks) {
      const now_ = new Set(rows.map((r) => keyOf(r.card)));
      changed = { from: d.asks, fresh: new Set(before ? [...now_].filter((k) => !before.has(k)) : []) };
      before = now_;
    }
    const has = new Map(FILTERS.map(([f]) => [f, rows.reduce((n, r) => n + passes(r, f), 0)]));
    if (!has.get(filter)) filter = 'all';
    const words = search(field.value.trim());
    found = rows.filter((r) => passes(r, filter) && (!words || g.words.get(r.i).includes(words)));
    const tools = rows.length > FEW || !!field.value || filter !== 'all';
    box.hidden = filters.hidden = !tools;
    // (Buttons stay where they are, so the pressed one keeps the focus.)
    const show = FILTERS.filter(([f]) => f === 'all' || has.get(f)).map(([f, label]) => {
      const button = filters.querySelector(`[data-filter="${f}"]`) || el('button', { type: 'button', class: 'filter', 'data-filter': f, onclick: () => pick(f) }, label(), f !== 'all' && el('span'));
      if (button.lastElementChild) button.lastElementChild.textContent = num(has.get(f));
      button.setAttribute('aria-pressed', String(filter === f));
      return button;
    });
    place(filters, show);
    none.textContent = rows.length && !found.length ? t('No cards found') : '';
    fill();
  }
  function pick(f) {
    filter = f;
    again();
  }

  /** Draw the rows down to `drawn`; the rest comes when it is scrolled to. */
  function fill() {
    const d = deck();
    const next = new Map();
    for (const r of found.slice(0, drawn)) {
      const words = { due: t('Due'), new: t('New'), learning: t('Learning'), aside: t('Set aside'), learnt: Number.isFinite(r.next) && relative(r.next, now()) }[r.state];
      let key = `${keyOf(r.card)}\n${words}\n${r.hard} ${r.asked.length} ${r.state} ${d.script}`;
      while (next.has(key)) key += '\n';
      const node = kept.get(key) || row(r, words, d);
      node.firstChild.dataset.key = `card ${r.i}`; // (to focus it again when it is drawn anew)
      next.set(key, node);
    }
    kept = next;
    place(items, [...next.values()]);
    watch.disconnect();
    if (found.length > drawn) watch.observe(end);
  }

  const keyOf = (c) => `${c.front}\n${c.back}\n${c.both}`;
  function row({ card, asked, state, hard }, words, { script }) {
    const both = asked.length > 1 && !card.gaps;
    return el(
      'li',
      { class: `${state === 'aside' ? 'off' : ''}${changed.fresh.has(keyOf(card)) ? ' in' : ''}`, lang: script },
      el(
        'button',
        { type: 'button', class: 'card-row', onclick: () => onOpen(card) },
        el('span', { class: 'sides' }, el('span', { class: 'rich front' }, card.gaps ? gapped(card.front) : rich(card.front)), card.back && el('span', { class: 'rich back' }, rich(card.back))),
        both && el('span', { class: 'both', title: t('Asked both ways'), role: 'img', 'aria-label': t('Asked both ways') }, icon(BOTH)),
        el('span', { class: 'state' }, hard && chip(t('Difficult'), 'hard'), chip(words, state === 'due' ? 'due' : '')),
      ),
    );
  }

  return {
    node,
    draw,
    stop: () => watch.disconnect(),
    get shown() {
      return found.flatMap((r) => r.asked);
    },
  };
}
