// A sitting on the screen: one card at a time, its answer, and how well it was known. The page (app.js) and the note's
// side panel (panel.js) both use it. session.js decides what comes next; this draws it and listens.
//
// Keys: Space or Enter shows the answer, then means "Good"; 1 to 4 answer; Z takes the last answer back; the arrows
// scroll a long card; Escape leaves.
// On touch screens the answered card can also be swiped: left for "Again", right for "Good".
import { el, icon, rich } from './dom.js';
import { AGAIN, EASY, GOOD, HARD } from './fsrs.js';
import { theme } from './notes-sdk.js';
import { amount, relative, t, tn } from './words.js';

const GRADES = [
  [AGAIN, () => t('Again')],
  [HARD, () => t('Hard')],
  [GOOD, () => t('Good')],
  [EASY, () => t('Easy')],
];
// The answer buttons come where "Show answer" was: a double tap mustn't answer too.
const SETTLE = 250;
const SWIPE = 84;

const IN = 'cubic-bezier(0.05, 0.7, 0.1, 1)';
const OUT = 'cubic-bezier(0.3, 0, 0.8, 0.15)';
const reduced = () => !!theme()?.motion?.reduced;

/** "10 min", "3 days", "2 mths": how long until a card comes back. */
function gap({ due, days }, now) {
  if (!days) return amount(Math.max(1, Math.round((due - now) / 60)), 'minute');
  if (days < 30) return amount(days, 'day');
  return days < 365 ? amount(days / 30.4, 'month') : amount(days / 365, 'year');
}

/**
 * Study in `root` until the session ends or the person leaves.
 *   session                    from session.js createSession()
 *   store                      where the answers go (decks.js); not used in practice
 *   titleOf(deckId)            the deck's name, shown when `mixed`
 *   scriptOf(deckId)           'ja', 'ko' or null, for the shapes of shared characters
 *   onExit()                   leave
 *   onOpen(deckId)             open the deck's note, or leave it out
 *   ending()                   { next, more }: when the next card comes back (or null), and { label, run } for a button
 *                              that goes on, both for the last screen
 * Returns { stop() }.
 */
export function startStudy(root, { session, store, titleOf, scriptOf, mixed = false, onExit, onOpen, ending, clock = () => Date.now() / 1000 }) {
  const { practice } = session;
  let shown = false;
  let since = 0; // when the buttons last changed places
  let turn = 0; // which card this is, so a late animation doesn't touch the next one
  let done = false;
  const given = []; // the answers, to take back

  // ---- The parts ----

  const bar = el('i');
  const progress = el('div', { class: 'progress', role: 'progressbar', 'aria-label': t('Progress'), 'aria-valuemin': '0', 'aria-valuemax': String(session.total) }, bar);
  const left = el('span', { class: 'left' });
  const undoButton = el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Undo'), title: t('Undo'), onclick: undo }, icon('undo'));
  const from = el('span', { class: 'from' });
  const openButton = onOpen && el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Open note'), title: t('Open note'), onclick: (e) => settled(e) && onOpen(session.current.deck) }, icon('note'));
  const question = el('div', { class: 'question rich' });
  const answer = el('div', { class: 'answer rich', id: 'answer' });
  const verdict = el('span', { class: 'verdict', 'aria-hidden': 'true' });
  const inner = el('div', { class: 'flash-inner' }, question, answer);
  const card = el('article', { class: 'flash', tabIndex: -1 }, inner, verdict);
  const stage = el('div', { class: 'stage' }, card);
  const actions = el('footer', { class: 'actions' });
  const status = el('p', { class: 'unsaved', role: 'status', hidden: true });
  const view = el(
    'section',
    { class: 'study' },
    el('header', { class: 'study-top' }, el('button', { class: 'icon-button', type: 'button', 'aria-label': t('Stop studying'), title: t('Stop studying'), onclick: onExit }, icon('back')), progress, left, undoButton),
    el('div', { class: 'study-sub' }, from, openButton),
    stage,
    status,
    actions,
  );

  // ---- Drawing ----

  function drawTop() {
    const finished = session.total - session.left;
    bar.style.transform = `scaleX(${session.total ? finished / session.total : 1})`;
    progress.setAttribute('aria-valuenow', String(finished));
    left.textContent = tn(session.left, '{n} left', '{n} left');
    undoButton.disabled = !session.canUndo;
  }

  function drawCard() {
    const { ask, deck } = session.current;
    const lang = scriptOf?.(deck) || null;
    for (const [box, text] of [[question, ask.question], [answer, ask.answer]]) {
      if (lang) box.lang = lang;
      else box.removeAttribute('lang');
      box.replaceChildren(...rich(text));
      box.classList.toggle('long', text.length > 60);
      box.classList.toggle('longer', text.length > 200);
    }
    from.textContent = practice ? t('Practice') : session.current.card ? (mixed ? titleOf(deck) : '') : mixed ? t('New · {deck}', { deck: titleOf(deck) }) : t('New');
    card.classList.toggle('shown', shown);
    answer.hidden = !shown;
    inner.scrollTop = 0;
    if (shown) toAnswer();
  }

  /** On a card too long to see at once: scroll to the answer, keeping as much of the question as fits. */
  function toAnswer() {
    const over = inner.scrollHeight - inner.clientHeight;
    if (over > 0) inner.scrollTop = Math.min(over, answer.offsetTop - inner.offsetTop);
  }

  function drawActions() {
    since = performance.now();
    if (!shown) {
      const show = el('button', { class: 'button primary show', type: 'button', onclick: (e) => settled(e) && reveal() }, t('Show answer'), hint(t('Space')));
      actions.className = 'actions';
      actions.replaceChildren(show);
      return;
    }
    const now = clock();
    const next = session.outcomes(now);
    const buttons = (practice ? [GRADES[0], [GOOD, () => t('Got it')]] : GRADES).map(([g, name]) =>
      el(
        'button',
        { class: `button grade g${g}`, type: 'button', 'data-grade': String(g), 'aria-describedby': g === GOOD ? 'answer' : null, onclick: (e) => settled(e) && grade(g) },
        el('span', { class: 'name' }, name()),
        next && el('span', { class: 'gap' }, gap(next[g - 1], now)),
        hint(practice ? (g === GOOD ? '2' : '1') : String(g)),
      ),
    );
    actions.className = `actions grades${practice ? ' two' : ''}`;
    actions.replaceChildren(...buttons);
    // (Screen readers say the button, and the answer as what describes it.)
    buttons.find((b) => b.dataset.grade === String(GOOD)).focus({ preventScroll: true });
  }
  const hint = (key) => el('kbd', { 'aria-hidden': 'true' }, key);
  const settled = (e) => !e.detail || performance.now() - since > SETTLE; // (detail is 0 for keys and screen readers)

  // ---- Turning the card over, and moving on ----

  function reveal() {
    if (shown || done) return;
    shown = true;
    const mine = turn;
    const swap = () => {
      card.classList.add('shown');
      answer.hidden = false;
      toAnswer();
    };
    drawActions();
    if (reduced()) return swap();
    // Half a turn with the front, half a turn with the back. (Not two faces back to back: WebKit doesn't scroll those.)
    card.animate([{ transform: 'none' }, { transform: 'rotateY(90deg)' }], { duration: 110, easing: OUT }).onfinish = () => {
      if (mine !== turn) return;
      swap();
      card.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'none' }], { duration: 240, easing: IN });
    };
  }

  /** Let the card just answered slide away on its own, so the next one is there at once. */
  function sendOff(g, start = 'none') {
    if (reduced()) return;
    const box = card.getBoundingClientRect();
    const inside = view.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('ghost', 'shown');
    const back = ghost.querySelector('.answer');
    back.hidden = false;
    back.removeAttribute('id');
    ghost.inert = true;
    Object.assign(ghost.style, { left: `${box.left - inside.left}px`, top: `${box.top - inside.top}px`, width: `${card.offsetWidth}px`, height: `${card.offsetHeight}px`, transform: 'none' });
    view.append(ghost);
    const way = g === AGAIN ? -1 : 1;
    const go = ghost.animate([{ transform: start, opacity: 1 }, { transform: `translateX(${way * 60}%) rotate(${way * 8}deg)`, opacity: 0 }], { duration: 220, easing: start === 'none' ? OUT : 'linear', fill: 'forwards' });
    go.onfinish = go.oncancel = () => ghost.remove();
  }

  function grade(g, start) {
    if (!shown || done) return;
    card.style.transform = ''; // (measured where it belongs; a swiped one starts from under the finger)
    sendOff(g, start);
    const result = session.answer(g, clock());
    if (!practice) store.record(result);
    given.push(result);
    move();
  }

  function move() {
    turn++;
    shown = false;
    verdict.className = 'verdict';
    card.getAnimations().forEach((a) => a.cancel());
    const next = session.next(clock());
    drawTop();
    if (!next) return finish();
    drawCard();
    drawActions();
    card.focus({ preventScroll: true });
    if (!reduced()) card.animate([{ transform: 'scale(0.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: IN, delay: 40, fill: 'backwards' });
  }

  function undo() {
    if (!session.canUndo) return;
    session.undo();
    const last = given.pop();
    if (!practice) store.takeBack(last);
    if (done) {
      done = false;
      view.classList.remove('over');
      stage.replaceChildren(card);
    }
    turn++;
    shown = true;
    card.getAnimations().forEach((a) => a.cancel());
    drawTop();
    drawCard();
    drawActions();
    if (!reduced()) card.animate([{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: IN });
  }

  // ---- The end ----

  function finish() {
    done = true;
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
  const own = (e) => (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('.icon-button');
  function onKey(e) {
    if (e.ctrlKey || e.metaKey ? e.key.toLowerCase() !== 'z' : e.altKey) return;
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
      const focused = shown && Number(document.activeElement?.dataset?.grade);
      if (!shown) reveal();
      else grade(focused || GOOD);
    } else if (shown && g >= 1 && g <= 4) {
      e.preventDefault();
      if (!e.repeat) grade(practice ? (g === 1 ? AGAIN : GOOD) : g);
    }
  }
  // (Firefox clicks a button when Space is let go, whatever happened to the key press.)
  const onKeyUp = (e) => e.key === ' ' && !done && own(e) && e.preventDefault();

  // ---- Touch: tap to turn over, swipe to answer ----

  card.addEventListener('click', (e) => {
    if (settled(e) && !shown && !done && getSelection().isCollapsed) reveal();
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
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      view.remove();
    },
  };
}
