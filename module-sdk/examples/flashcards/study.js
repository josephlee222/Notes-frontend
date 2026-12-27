// A sitting on the screen: one card at a time, its answer, and how well it was known. The page (app.js) and the note's
// side panel (panel.js) both use it. session.js decides what comes next; this draws it and listens.
//
// A card is answered in the way its deck is set to: think of it and look, choose from four, or type it. However it was,
// the person has the last word on how well they knew it; what they chose or typed only suggests an answer.
//
// Keys (while there is nothing to type): Space or Enter shows the answer, then gives the suggested one (Good, or Again after a wrong answer); 1 to 4
// choose or answer; Z takes the last answer back; R reads aloud; E opens the card; the arrows scroll a long card; Escape
// leaves.
// On touch screens the answered card can also be swiped: left for "Again", right for "Good".
import { checkAsk, choices, isReading, plainText, RIGHT, WRONG } from './answers.js';
import { openCard } from './cardform.js';
import { OPTIONS } from './decks.js';
import { el, gapped, icon, isComposing, outlined, reduced, rich } from './dom.js';
import { AGAIN, dayOf, EASY, GOOD, HARD, REVIEW } from './fsrs.js';
import { withoutReadings } from './kana.js';
import { bar as appBar } from './notes-sdk.js';
import { canSay, hush, languageOf, onVoices, say } from './speech.js';
import { hideSnack, openMenu, snack } from './ui.js';
import { amount, language, relative, t, tn } from './words.js';

const GRADES = [
  [AGAIN, () => t('Again')],
  [HARD, () => t('Hard')],
  [GOOD, () => t('Good')],
  [EASY, () => t('Easy')],
];
// The answer buttons come where "Show answer" was: a double tap mustn't answer too.
const SETTLE = 250;
const SWIPE = 84;
// Longer answers are too much to type.
const TYPED = 60;

const IN = 'cubic-bezier(0.05, 0.7, 0.1, 1)';
const OUT = 'cubic-bezier(0.3, 0, 0.8, 0.15)';

/** "10 min", "3 days", "2 mths": how long until a card comes back. */
function gap({ due, days }, now) {
  if (!days) return amount(Math.max(1, Math.round((due - now) / 60)), 'minute');
  if (days < 30) return amount(days, 'day');
  return days < 365 ? amount(days / 30.4, 'month') : amount(days / 365, 'year');
}

/** How a card is asked: 'show', 'choose' or 'type'. */
function wayFor({ ask, card }, { ask: way }) {
  const want = way === 'grow' ? (card?.state === REVIEW ? 'type' : 'choose') : way;
  if (want !== 'type') return want;
  const text = plainText(ask.want ?? ask.answer);
  return text.trim() && text.length <= TYPED && !/!\[/.test(ask.answer) ? 'type' : 'show';
}

/**
 * Study in `root` until the session ends or the person leaves.
 *   session                    from session.js createSession()
 *   store                      where the decks are and the answers go (decks.js)
 *   mixed                      more than one deck is asked: say which a card is from
 *   title, depth               for the app bar, where there is one: what is studied, and how deep in the page this is
 *   onExit()                   leave
 *   onOpen(deckId)             open the deck's note, or leave it out
 *   ending()                   { next, more }: when the next card comes back (or null), and { label, run } for a button
 *                              that goes on, both for the last screen
 * Returns { stop() }.
 */
export function startStudy(root, { session, store, mixed = false, title = '', depth = 1, onExit, onOpen, ending, clock = () => Date.now() / 1000 }) {
  const { practice } = session;
  let shown = false;
  let since = 0; // when the buttons last changed places
  let began = 0; // when the card was drawn
  let turn = 0; // which card this is, so a late animation doesn't touch the next one
  let done = false;
  let way = 'show'; // how this card is asked
  let given = null; // what was typed or chosen: { result, text }; without text when they said they don't know
  let read = false; // they typed how the word is read, and are asked for the answer again
  let slow = false; // said again at once: slower
  let busy = false; // a dialog about the card is open
  let heard = false; // something of this card was read aloud
  let putBack = null; // undoes that a card was left out, until the next answer

  const deckOf = ({ deck }) => store.get(deck);
  const titleOf = (item) => deckOf(item)?.title || t('Untitled');
  // (A deck can go while it is studied, when its note is deleted.)
  const optionsNow = () => (deckOf(session.current) ? store.options(deckOf(session.current)) : OPTIONS);

  // ---- The parts ----

  const bar = el('i');
  const progress = el('div', { class: 'progress', role: 'progressbar', 'aria-label': t('Progress'), 'aria-valuemin': '0', 'aria-valuemax': String(session.total) }, bar);
  const left = el('span', { class: 'left' });
  const undoButton = el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Undo'), title: t('Undo'), onclick: undo }, icon('undo'));
  const from = el('span', { class: 'from' });
  const sayButton = el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Read aloud'), title: t('Read aloud'), hidden: true, onclick: (e) => (speak(), e.detail && toEntry()) }, icon('say'));
  const moreButton = el('button', { class: 'icon-button', type: 'button', 'aria-label': t('More'), title: t('More'), 'aria-haspopup': 'menu', onclick: (e) => settled(e) && openMore() }, icon('more'));
  const question = el('div', { class: 'question rich', id: 'question' });
  const entry = el('input', { class: 'field entry', type: 'text', maxLength: 200, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', dir: 'auto', 'aria-label': t('Your answer'), 'aria-describedby': 'question', placeholder: t('Your answer'), oninput: () => drawCheck() });
  const said = el('p', { class: 'said', role: 'status' });
  const answer = el('div', { class: 'answer rich', id: 'answer' });
  const verdict = el('span', { class: 'verdict', 'aria-hidden': 'true' });
  const inner = el('div', { class: 'flash-inner' }, question, entry, said, answer);
  const card = el('article', { class: 'flash', tabIndex: -1, 'aria-labelledby': 'question' }, inner, verdict);
  const stage = el('div', { class: 'stage' }, card);
  const actions = el('footer', { class: 'actions' });
  const status = el('p', { class: 'unsaved', role: 'status', hidden: true });
  const view = el(
    'section',
    { class: 'study' },
    !appBar.here && el('header', { class: 'study-top' }, el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Stop studying'), title: t('Stop studying'), onclick: onExit }, icon('back')), progress, left, undoButton),
    el('div', { class: 'study-sub' }, from, sayButton, !appBar.here && moreButton),
    stage,
    status,
    actions,
  );

  // ---- Drawing ----

  function drawTop() {
    const canUndo = session.canUndo || !!putBack;
    appBar.set({
      title,
      subtitle: done ? '' : tn(session.left, '{n} left', '{n} left'),
      depth,
      back: onExit,
      progress: session.total ? 1 - session.left / session.total : 1,
      actions: outlined([
        { id: 'undo', icon: 'undo', label: t('Undo'), disabled: !canUndo, stay: true, onPress: undo },
        !done && session.current && { id: 'more', icon: 'more', label: t('This card'), menu: outlined(cardItems()) },
      ]),
    });
    progress.setAttribute('aria-valuemax', String(session.total));
    const finished = session.total - session.left;
    bar.style.transform = `scaleX(${session.total ? finished / session.total : 1})`;
    progress.setAttribute('aria-valuenow', String(finished));
    left.textContent = tn(session.left, '{n} left', '{n} left');
    undoButton.disabled = !canUndo;
  }

  function drawCard() {
    const item = session.current;
    const { ask } = item;
    const lang = deckOf(item)?.script || null;
    for (const [box, text] of [[question, ask.question], [answer, ask.answer]]) {
      if (lang) box.lang = lang;
      else box.removeAttribute('lang');
      box.replaceChildren(...(ask.want == null ? rich(text) : gapped(text)), ...(box === answer && ask.extra ? [el('div', { class: 'extra' }, rich(ask.extra))] : []));
      const plain = withoutReadings(ask.want == null ? text : plainText(text));
      // (Characters are twice as wide as letters.)
      const wide = plain.match(/[\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/g)?.length || 0;
      box.classList.toggle('long', plain.length > 60 || wide > 12);
      box.classList.toggle('longer', plain.length + wide > 200);
    }
    const title = mixed ? titleOf(item) : topicOf(item);
    from.textContent = practice ? t('Practice') : item.card ? title : title ? t('New · {deck}', { deck: title }) : t('New');
    card.classList.toggle('shown', shown);
    drawAnswer();
    inner.scrollTop = 0;
    if (shown) toAnswer();
    drawSay();
  }

  /** What was typed or chosen, and the answer once it may be seen. */
  function drawAnswer() {
    const { want } = session.current.ask;
    answer.hidden = !shown;
    // (A sentence is read once, with its gap filled.)
    question.hidden = shown && want != null;
    entry.hidden = shown || way !== 'type';
    card.classList.toggle('typing', !entry.hidden);
    said.hidden = shown ? given?.text == null : !read;
    if (said.hidden) return said.replaceChildren();
    const { result, text } = shown ? given : { result: RIGHT };
    said.className = `said ${result}`;
    said.replaceChildren(...(result === RIGHT ? [icon('check'), shown ? t('Right') : t('That’s how it’s read. What does it mean?')] : [result !== WRONG ? t('Almost. You wrote') : way === 'type' ? t('You wrote') : t('You chose'), ' ', el('q', null, rich(text))]));
    return undefined;
  }

  const topicOf = (item) => {
    const deck = deckOf(item);
    return (deck?.topics.length && deck.cards[item.ask.pair]?.topic) || '';
  };

  /** On a card too long to see at once: scroll to the answer, keeping as much of the question as fits. */
  function toAnswer() {
    const over = inner.scrollHeight - inner.clientHeight;
    if (over > 0) inner.scrollTop = Math.min(over, answer.offsetTop - inner.offsetTop);
  }

  let options = null; // the answers to choose from

  function drawActions() {
    since = performance.now();
    // (The buttons to answer take less room than the choices did: the card stays where it is.)
    actions.style.minHeight = shown && way === 'choose' && given ? `${actions.offsetHeight}px` : '';
    if (shown) return drawGrades();
    const show = (label, more) => el('button', { class: 'button primary show', type: 'button', onclick: (e) => settled(e) && reveal() }, label, more);
    if (way === 'choose') {
      actions.className = 'actions choices';
      actions.replaceChildren(
        ...options.map((o, i) => el('button', { class: `button choice rich${o.text.length > 22 ? ' long' : ''}`, type: 'button', lang: deckOf(session.current)?.script || null, onclick: (e) => settled(e) && pick(i) }, hint(String(i + 1)), el('span', null, rich(o.text)))),
        el('button', { class: 'button text dunno', type: 'button', onclick: (e) => settled(e) && reveal({ result: WRONG }) }, t('I don’t know')),
      );
    } else {
      actions.className = 'actions';
      actions.replaceChildren(way === 'type' ? show('') : show(t('Show answer'), hint(t('Space'))));
      if (way === 'type') drawCheck();
    }
    return undefined;
  }

  /** The button under a card to type: it looks at what was typed, if anything was. */
  function drawCheck() {
    const button = actions.querySelector('.show');
    if (way === 'type' && !shown && button) button.replaceChildren(entry.value.trim() ? t('Check') : t('Show answer'), hint('Enter'));
  }

  function drawGrades() {
    const now = clock();
    const next = session.outcomes(now);
    const suggested = given?.result === WRONG ? AGAIN : GOOD;
    const buttons = (practice ? [GRADES[0], [GOOD, () => t('Got it')]] : GRADES).map(([g, name]) =>
      el(
        'button',
        { class: `button grade g${g}${g === suggested ? ' suggested' : ''}`, type: 'button', 'data-grade': String(g), 'aria-describedby': g === suggested ? 'answer' : null, onclick: (e) => settled(e) && grade(g) },
        el('span', { class: 'name' }, name()),
        next && el('span', { class: 'gap-time' }, gap(next[g - 1], now)),
        hint(practice ? (g === GOOD ? '2' : '1') : String(g)),
      ),
    );
    actions.className = `actions grades${practice ? ' two' : ''}`;
    actions.replaceChildren(...buttons);
    // (Screen readers say the button, and the answer as what describes it.)
    focus(actions.querySelector('.suggested'));
  }
  const hint = (key) => el('kbd', { 'aria-hidden': 'true' }, key);
  const settled = (e) => !e.detail || performance.now() - since > SETTLE; // (detail is 0 for keys and screen readers)

  // ---- Turning the card over, and moving on ----

  /** Show the answer; `answered`: { result, text } when something was typed or chosen, or people said they don't know. */
  function reveal(answered) {
    if (shown || done) return;
    if (way === 'type' && !answered) {
      const text = entry.value.trim();
      const { ask } = session.current;
      const result = text ? checkAsk(text, ask) : WRONG;
      // (Right, but not what the card asks: say so instead of counting it as wrong.)
      if (result !== RIGHT && isReading(text, ask)) {
        read = true;
        entry.value = '';
        drawAnswer();
        drawCheck();
        return toEntry();
      }
      answered = text ? { result, text } : { result };
    }
    shown = true;
    given = answered || null;
    const mine = turn;
    const swap = () => {
      card.classList.add('shown');
      drawAnswer();
      if (inner.scrollHeight > inner.clientHeight) actions.style.minHeight = '';
      toAnswer();
      drawSay();
    };
    drawActions();
    slow = false;
    if (optionsNow().aloud) speak();
    if (reduced()) return swap();
    // Half a turn with the front, half a turn with the back. (Not two faces back to back: WebKit doesn't scroll those.)
    card.animate([{ transform: 'none' }, { transform: 'rotateY(90deg)' }], { duration: 110, easing: OUT }).onfinish = () => {
      if (mine !== turn) return;
      swap();
      card.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'none' }], { duration: 240, easing: IN });
    };
  }

  function pick(i) {
    const { text, right } = options[i] || {};
    if (text != null) reveal({ result: right ? RIGHT : WRONG, text });
  }

  /** Let the card just answered slide away on its own, so the next one is there at once. */
  function sendOff(g, start = 'none') {
    if (reduced()) return;
    const box = card.getBoundingClientRect();
    const inside = view.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('ghost', 'shown');
    for (const part of ghost.querySelectorAll('[id]')) part.removeAttribute('id');
    ghost.inert = true;
    Object.assign(ghost.style, { left: `${box.left - inside.left}px`, top: `${box.top - inside.top}px`, width: `${card.offsetWidth}px`, height: `${card.offsetHeight}px`, transform: 'none' });
    view.append(ghost);
    const way = g === AGAIN ? -1 : 1;
    const go = ghost.animate([{ transform: start, opacity: 1 }, { transform: `translateX(${way * 60}%) rotate(${way * 8}deg)`, opacity: 0 }], { duration: 220, easing: start === 'none' ? OUT : 'linear', fill: 'forwards' });
    go.onfinish = go.oncancel = () => ghost.remove();
  }

  function grade(g, start) {
    if (!shown || done || busy) return;
    card.style.transform = ''; // (measured where it belongs; a swiped one starts from under the finger)
    sendOff(g, start);
    const result = session.answer(g, clock(), (performance.now() - began) / 1000);
    if (!practice) store.record(result);
    putBack = null;
    move();
  }

  function move() {
    turn++;
    shown = false;
    given = null;
    read = false;
    verdict.className = 'verdict';
    hush();
    slow = false;
    card.getAnimations().forEach((a) => a.cancel());
    const next = session.current || session.next(clock());
    drawTop();
    if (!next) return finish();
    began = performance.now();
    heard = false;
    prepare();
    drawCard();
    drawActions();
    focus(card);
    toEntry();
    if (optionsNow().aloud === 'both') speak();
    if (!reduced()) card.animate([{ transform: 'scale(0.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: IN, delay: 40, fill: 'backwards' });
  }

  /** (Not while the keyboard is on Undo in the app bar, for the next one: it would be taken away from there.) */
  function focus(e) {
    if (document.hasFocus()) e.focus({ preventScroll: true });
  }
  /** Back to the field, where there is one: a card to type is answered from the keyboard. */
  function toEntry() {
    if (way === 'type' && !shown && !done) focus(entry);
  }

  /** Go on after the last screen. */
  function reopen() {
    if (!done) return;
    done = false;
    view.classList.remove('over');
    stage.replaceChildren(card);
  }

  /** How the current card is asked, and what there is to choose from. */
  function prepare() {
    const item = session.current;
    const deck = deckOf(item);
    way = deck?.cards ? wayFor(item, optionsNow()) : 'show';
    entry.value = '';
    if (way !== 'choose') return;
    options = choices(item.ask, deck.asks, `${item.ask.id} ${item.card?.reps || 0} ${practice ? turn : dayOf(clock())}`, (a) => deck.cards[a.pair]?.topic);
    if (!options) way = 'show';
  }

  function undo() {
    if (busy) return undefined;
    if (putBack) {
      hideSnack();
      return putBack();
    }
    if (!session.canUndo) return undefined;
    const last = session.undo();
    if (!practice) store.takeBack(last);
    reopen();
    turn++;
    shown = true;
    given = null;
    read = false;
    slow = false;
    began = performance.now();
    hush();
    prepare();
    card.getAnimations().forEach((a) => a.cancel());
    drawTop();
    drawCard();
    drawActions();
    if (!reduced()) card.animate([{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: IN });
    return undefined;
  }

  // ---- Reading aloud ----

  /** What can be read of the current card: [text, language], or null. The answer once it shows, else the question. */
  function readable() {
    const item = session.current;
    const deck = item && deckOf(item);
    if (!deck) return null;
    const { front, back } = optionsNow();
    const { ask } = item;
    const side = (text, own) => [text.replace(/\{\{(?:\|[^{}]*)?\}\}/g, '…'), own === 'auto' ? languageOf(text, deck.script, language()) : own];
    const asked = side(ask.question, ask.reverse ? back : front);
    const answered = side(ask.answer, ask.reverse || ask.want != null ? front : back);
    return (shown ? [answered, asked] : [asked]).find(([, lang]) => canSay(lang)) || null;
  }
  function drawSay() {
    sayButton.hidden = !readable();
  }
  function speak() {
    const what = !done && readable();
    if (!what) return;
    say(...what, { slow });
    slow = !slow;
    heard = true;
  }
  const deaf = onVoices(() => {
    if (done || !session.current) return;
    drawSay();
    // (The voices weren't there yet when the first card came.)
    if (!heard && !shown && optionsNow().aloud === 'both') speak();
  });

  // ---- The card itself ----

  const canWrite = () => deckOf(session.current)?.note.permission !== 'view';

  const cardItems = () => [
    { label: canWrite() ? t('Edit card') : t('About this card'), icon: 'edit', onPick: edit },
    { label: t('Set aside'), icon: 'aside', onPick: () => leaveOut('aside', t('Set aside, not asked any more')) },
    { label: t('I know this already'), icon: 'known', onPick: () => leaveOut('known', t('Asked again in a month or more')) },
    onOpen && { divider: true },
    onOpen && { label: t('Open note'), icon: 'note', onPick: () => onOpen(session.current.deck) },
  ];
  const openMore = () => openMenu(moreButton, cardItems(), { label: t('This card') });

  function leaveOut(how, text) {
    const deck = deckOf(session.current);
    if (!deck || done) return;
    const mine = deck.asks.filter((a) => a.pair === session.current.ask.pair);
    const unmark = store.mark(deck, mine, how);
    const back = without(deck, new Set(mine.map((a) => a.id)), unmark);
    snack(text, back);
  }
  /** The deck's note was changed: ask what its cards say now, in their new places. `map` as from store.edit(). */
  const follow = (deck, map = new Map()) =>
    session.change((i) => {
      const now = i.deck === deck.id ? map.get(i.ask.id) : i.ask;
      return now === undefined ? deck.asks.find((a) => a.id === i.ask.id) || i.ask : now;
    });
  /** Go on without some of a deck's cards. Gives a function that has them asked again, once unmark() did its part; that
   *  may take a moment, and gives false when it couldn't. */
  function without(deck, ids, unmark = () => {}) {
    const was = session.current;
    const back = session.leave((i) => i.deck === deck.id && ids.has(i.ask.id));
    const undoThis = async () => {
      if (over) return;
      if (putBack === undoThis) putBack = null;
      if ((await unmark()) === false || over) return;
      back();
      follow(deck);
      reopen();
      move();
    };
    putBack = undoThis;
    if (session.current !== was) sendOff(EASY);
    if (!session.current) move();
    else drawTop();
    return undoThis;
  }

  async function edit() {
    const { current } = session;
    const deck = current && deckOf(current);
    if (!deck?.cards || busy || done) return;
    busy = true;
    let back = null;
    const outcome = await openCard({ store, deck, card: deck.cards[current.ask.pair], canWrite: canWrite(), onUndo: () => back?.() });
    busy = false;
    if (over || !outcome) return toEntry();
    if (outcome.gone) {
      back = without(deck, new Set(outcome.gone), outcome.undo);
      follow(deck);
      return undefined;
    }
    follow(deck, outcome.map);
    if (!session.current) {
      sendOff(EASY);
      return move();
    }
    if (!shown) prepare();
    drawTop();
    drawCard();
    drawActions();
    return undefined;
  }

  // ---- The end ----

  function finish() {
    done = true;
    drawTop();
    hush();
    const { cards, right } = session.summary;
    const { next = null, more = null } = ending?.() || {};
    const goOn = async (e) => {
      const button = e.currentTarget;
      if (!settled(e)) return;
      button.disabled = true; // (it may take a moment)
      await more.run();
      button.disabled = false;
    };
    view.classList.add('over');
    const back = el('button', { class: `button ${more ? '' : 'primary'}`, type: 'button', onclick: (e) => settled(e) && onExit() }, t('Done'));
    stage.replaceChildren(
      el(
        'div',
        { class: 'finish', role: 'status' },
        el('div', { class: 'badge' }, icon('check')),
        el('h2', null, practice ? t('Practice done') : t('Done for now')),
        el('p', null, cards ? tn(cards, '{n} card, {right} known the first time', '{n} cards, {right} known the first time', { right }) : t('There is nothing to ask right now.')),
        !practice && next ? el('p', null, t('Next cards {when}', { when: relative(next, clock()) })) : null,
      ),
    );
    actions.className = 'actions ends';
    actions.replaceChildren(...[more && el('button', { class: 'button primary', type: 'button', onclick: goOn }, more.label), back].filter(Boolean));
    since = performance.now();
    actions.lastChild.focus({ preventScroll: true });
  }

  // ---- Keys ----

  // Space and Enter are handled here for every button but the round ones, so holding one down can't answer card after
  // card, and it doesn't matter where the focus is.
  const own = (e) => (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('.icon-button, .snack, .dunno');
  function onKey(e) {
    if (busy || isComposing(e)) return;
    if (e.target === entry) {
      // Typing: only Enter and Escape are ours.
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault();
      if (e.key === 'Escape') onExit();
      else if (!e.repeat) reveal();
      return;
    }
    if (e.ctrlKey || e.metaKey ? e.key.toLowerCase() !== 'z' : e.altKey) return;
    // (What is typed on a card to type is the answer, wherever the focus went: the field gets this letter too.)
    if (way === 'type' && !shown && !done && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) return void toEntry();
    const g = Number(e.key);
    if (e.key === 'Escape') {
      e.preventDefault();
      onExit();
    } else if (e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (!e.repeat) undo();
    } else if (done) {
      // The last screen has ordinary buttons, but the key that gave the last answer may still be down.
      if (own(e) && e.repeat) e.preventDefault();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      inner.scrollBy({ top: e.key === 'ArrowDown' ? 80 : -80, behavior: reduced() ? 'auto' : 'smooth' });
    } else if (own(e)) {
      e.preventDefault();
      if (e.repeat) return;
      // On a button of its own meaning (Again, say), that button.
      const focused = document.activeElement;
      if (shown) grade(Number(focused?.dataset?.grade) || (given?.result === WRONG ? AGAIN : GOOD));
      else if (way !== 'choose') reveal();
      else if (focused?.classList.contains('choice')) pick([...actions.children].indexOf(focused));
      // (Not known by accident: Space alone chooses nothing.)
    } else if (e.key.toLowerCase() === 'r') {
      if (!e.repeat) speak();
    } else if (e.key.toLowerCase() === 'e') {
      e.preventDefault();
      if (!e.repeat) edit();
    } else if (!shown && way === 'choose' && g >= 1 && g <= options.length) {
      e.preventDefault();
      if (!e.repeat) pick(g - 1);
    } else if (shown && g >= 1 && g <= 4) {
      e.preventDefault();
      if (!e.repeat) grade(practice ? (g === 1 ? AGAIN : GOOD) : g);
    }
  }
  // (Firefox clicks a button when Space is let go, whatever happened to the key press. Those in dialogs aren't ours.)
  const onKeyUp = (e) => e.key === ' ' && !done && !busy && view.contains(e.target) && own(e) && e.preventDefault();

  // ---- Touch: tap to turn over, swipe to answer ----

  card.addEventListener('click', (e) => {
    if (way === 'show' && settled(e) && !shown && !done && getSelection().isCollapsed) reveal();
    else if (e.target !== entry) toEntry();
  });
  card.addEventListener('pointerdown', (down) => {
    if (down.pointerType === 'mouse' || !shown || done || !down.isPrimary) return;
    const mine = turn;
    let dx = 0;
    let swiping = false;
    const place = () => `translateX(${dx}px) rotate(${dx / 28}deg)`;
    const follow = (e) => {
      if (e.pointerId !== down.pointerId) return;
      dx = e.clientX - down.clientX;
      if (!swiping) {
        if (Math.abs(dx) < 10) return;
        swiping = true;
        card.setPointerCapture?.(e.pointerId);
        card.getAnimations().forEach((a) => a.finish());
      }
      card.style.transform = place();
      const g = dx < 0 ? AGAIN : GOOD;
      verdict.textContent = g === AGAIN ? t('Again') : practice ? t('Got it') : t('Good');
      verdict.className = `verdict on g${g}${Math.abs(dx) > SWIPE ? ' sure' : ''}`;
    };
    const end = (e) => {
      if (e.pointerId !== down.pointerId) return;
      card.removeEventListener('pointermove', follow);
      card.removeEventListener('pointerup', end);
      card.removeEventListener('pointercancel', end);
      if (!swiping || mine !== turn) return;
      const at = place();
      if (e.type === 'pointerup' && Math.abs(dx) > SWIPE) return grade(dx < 0 ? AGAIN : GOOD, at);
      card.style.transform = '';
      verdict.className = 'verdict';
      if (!reduced()) card.animate([{ transform: at }, { transform: 'none' }], { duration: 260, easing: IN });
    };
    card.addEventListener('pointermove', follow);
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
  });

  // ---- Start ----

  let over = false;
  root.replaceChildren(view);
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKeyUp);
  move();

  return {
    /** Whether the answers reach the server: say so when they don't. */
    unsaved(message) {
      status.textContent = message || '';
      status.hidden = !message;
    },
    get over() {
      return done;
    },
    stop() {
      over = done = true;
      hush();
      deaf();
      hideSnack();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      view.remove();
    },
  };
}
