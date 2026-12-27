// The garden of a month: a place for every day, on a hill for every week, with a plant on the days that have one. Days are
// buttons in a grid, like a calendar: the arrow keys go from one to another.
import { addDays, dayIn, isLate, weeksOf } from './days.js';
import { animate, el, picture, reduced } from './dom.js';
import { distance, hill, measure, SHADE, stars } from './land.js';
import { moodOf } from './moods.js';
import { BOX, HEIGHT, plant } from './plants.js';
import { between, pick, random } from './random.js';
import { visitorsFor, VISITOR_BOX } from './visitors.js';
import { dayName, t, together, weekdayName } from './words.js';

const HILLS = 6; // shades of green, from the back to the front (garden.css)
const ABOVE = 16; // how far a hill's picture begins over its own edge
const SWIPE = 44; // px sideways that go to another month
const PULL = 56; // px that the land comes along, at most: its hills are that much wider (land.js BESIDE)
const PLANTING = 1400; // ms from a tap until its plant has grown
const HOME = 'home'; // the seed of what is far away: that is the same all year

// A little sign beside a plant whose day has words.
const SIGN = '<g class="sign"><path d="M14 4V-6" stroke="#9b7652" stroke-width="1.8" stroke-linecap="round"/><rect x="8.4" y="-12.6" width="11.4" height="8" rx="1.4" fill="#fff8ea"/><path d="M10.6 -10h7M10.6 -7.4h4.6" stroke="#b79a78" stroke-width="1.1" stroke-linecap="round"/></g>';
const SOIL = '<g transform="translate(0 -4) scale(1.4)"><ellipse class="glow" cy="0" rx="19" ry="7.4"/><path class="soil" d="M-14 3.4C-12 -3.4 -6 -6.4 0 -6.4C6 -6.4 12 -3.4 14 3.4C8 5.4 -8 5.4 -14 3.4Z"/><path class="soil-lit" d="M-10 0C-7.6 -3.4 -4 -5 0 -5C2.6 -5 5 -4.4 7 -3.2C2 -3.6 -4 -2.6 -10 0Z"/></g>';
const CLOUD = '<path d="M8 32a8 8 0 0 1 1-15.900a13 13 0 0 1 24-5.100a16 16 0 0 1 30 4a10 10 0 0 1 14 6a6 6 0 0 1 1 11z"/>';

/** A plant as a picture. seed: the day it is of. */
export const plantPicture = (mood, seed, { words = false } = {}) => {
  const kind = moodOf(mood).plant;
  // (.reach: what can be pressed of it, a little more than its thin stem.)
  return picture(BOX, `<ellipse class="shadow" cy="2.6" rx="15" ry="3.6"/><rect class="reach" x="-15" y="${-HEIGHT[kind]}" width="30" height="${HEIGHT[kind] + 4}" rx="12"/>${plant(kind, seed)}${words ? SIGN : ''}`, 'plant');
};

/** onPick(day) when a day is pressed; onTurn(1 or -1) when the person goes on to the next month or back. */
export function createGarden({ onPick, onTurn }) {
  const land = el('div', { class: 'land', role: 'grid' });
  const sky = el('div', { class: 'sky', 'aria-hidden': 'true' });
  const shade = picture({ width: 0, height: 0 }, SHADE, 'shades');
  const node = el('div', { class: 'garden' }, shade, sky, land);
  let asked = null; // what draw() was given last
  let shown = null; // what is drawn: the same, unless there was no room for it (the page wasn't on screen)
  let size = null; // [width, height] of what is drawn
  let map = null; // where everything is (land.js measure)
  let skyFor = ''; // the size that the sky was drawn for
  let spots = new Map(); // day -> { node, button, later, plant, is, mood }: `is` says what is drawn there; mood: 0 without a plant
  let animals = new Map(); // id -> node
  const places = new Map(); // id -> [x, y] of the ones that sit still
  let animal = 1; // how big they are
  let seat = null; // the butterfly's plant: { day, mood, x, y }
  let at = null; // the day the Tab key goes to

  // ---- Building --------------------------------------------------------------------------------------------------------

  function buildSky() {
    const cloud = (x, y, w, delay) => el('div', { class: 'cloud', style: { left: `${x}%`, top: `${y}%`, '--w': `${w}px`, '--delay': `${delay}s` } }, picture({ width: 86, height: 34 }, CLOUD));
    sky.replaceChildren(
      ...stars(HOME).map((s) => el('i', { class: 'star', style: { left: `${s.x}%`, top: `${s.y}%`, width: `${s.size * 1.6}px`, height: `${s.size * 1.6}px`, opacity: String(s.bright) } })),
      el('div', { class: 'sun' }),
      cloud(8, 16, 84, 0),
      cloud(44, 6, 58, -9),
      cloud(86, 46, 60, -4),
      picture({ width: map.width, height: map.sky }, distance(map, HOME), 'distance'),
    );
  }

  function build() {
    const { month } = shown;
    const [width, height] = size;
    const weeks = weeksOf(month);
    seat = null;
    map = measure(width, height, weeks.length, month, parseFloat(getComputedStyle(node).getPropertyValue('--covered')) || 0);
    for (const [name, value] of Object.entries({ sky: map.sky, row: map.row, column: map.column, edge: map.edge })) node.style.setProperty(`--${name}`, `${value.toFixed(2)}px`);
    node.style.setProperty('--scale', map.scale.toFixed(3));
    animal = Math.min(1.5, Math.max(0.9, map.scale * 1.15));
    node.style.setProperty('--animal', animal.toFixed(3));
    // (The same all year: another month leaves its clouds where they are.)
    if (skyFor !== `${size}`) buildSky();
    skyFor = `${size}`;
    spots = new Map();
    animals = new Map();
    places.clear();
    land.setAttribute('aria-label', shown.label);
    land.replaceChildren(
      ...weeks.map((days, week) => {
        const top = map.sky + week * map.row - ABOVE;
        const deep = height - top;
        return el(
          'div',
          { class: 'week', role: 'row', style: { top: `${top}px`, height: `${deep}px`, '--hill': `var(--hill-${Math.round((week * (HILLS - 1)) / (weeks.length - 1))})` } },
          picture({ width, height: deep }, hill(map, week, top, deep, month), 'hill'),
          days.map((day, weekday) => day && buildDay(day, week, weekday, top)),
        );
      }),
      el('div', { class: 'weekdays', 'aria-hidden': 'true' }, Array.from({ length: 7 }, (_, i) => el('span', null, weekdayName(i, 'narrow')))),
    );
  }

  function buildDay(day, week, weekday, top) {
    const x = map.middle(weekday);
    const later = day > shown.today;
    const date = el('span', { class: 'date' }, String(dayIn(day)));
    const spot = later ? el('div', { class: 'spot' }, date) : el('button', { class: 'spot', type: 'button', tabindex: '-1', 'data-day': day }, date);
    const cell = el('div', { class: `day${later ? ' later' : ''}`, role: 'gridcell', 'aria-colindex': String(weekday + 1), style: { left: `${x.toFixed(1)}px`, top: `${(map.root(week, x) - top).toFixed(1)}px` } }, spot);
    spots.set(day, { node: cell, button: spot, later, plant: null, is: null, mood: 0 });
    return cell;
  }

  // ---- Drawing ---------------------------------------------------------------------------------------------------------

  function drawDay(day, spot) {
    if (spot.later) return;
    const { today, selected } = shown;
    const entry = shown.get(day);
    const isToday = day === today;
    spot.node.classList.toggle('is-today', isToday);
    spot.node.classList.toggle('selected', day === selected);
    if (day === selected) spot.button.setAttribute('aria-current', 'true');
    else spot.button.removeAttribute('aria-current');
    const is = !shown.ready ? 'waiting' : entry ? `${entry.mood}${entry.words ? ' words' : ''}` : isToday ? 'soil' : 'empty';
    if (spot.is === is) return;
    const old = spot.plant;
    // A plant that goes, or makes room for another, sinks into the ground.
    if (spot.mood && spot.mood !== entry?.mood) animate(old, [{ transform: 'none' }, { transform: 'scale(0.7, 0)' }], { duration: 220 }).then(() => old.remove());
    else old?.remove();
    spot.is = is;
    spot.mood = entry?.mood || 0;
    spot.plant = entry ? plantPicture(entry.mood, day, { words: !!entry.words }) : is === 'soil' ? picture(BOX, SOIL, 'plant bed') : is === 'empty' ? el('span', { class: 'plus', 'aria-hidden': 'true' }, '+') : null;
    if (spot.plant) spot.button.prepend(spot.plant);
    spot.button.setAttribute(
      'aria-label',
      together(isToday && !isLate(Date.now()) && t('Today'), dayName(day, today.slice(0, 4)), entry ? t(moodOf(entry.mood).name) : shown.ready && t('nothing planted'), entry?.words && t('with words')),
    );
  }

  /** arrive: a new one comes for a plant that is just being planted; built: the garden is new, and they were there already. */
  function drawVisitors({ arrive, built }) {
    const here = shown.ready ? visitorsFor(shown.count) : [];
    for (const [id, gone] of animals) {
      if (here.some((v) => v.id === id)) continue;
      animals.delete(id);
      places.delete(id);
      if (id === 'butterfly') seat = null;
      animate(gone, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).then(() => gone.remove());
    }
    const weeks = land.querySelectorAll('.week');
    let flutter = null; // the butterfly, when it is new: it looks for a place when the others have theirs
    for (const v of here) {
      if (animals.has(v.id)) {
        // The plant that it sat on is another one now, or gone.
        if (!v.at && seat && spots.get(seat.day)?.mood !== seat.mood) fly();
        continue;
      }
      const guest = picture(VISITOR_BOX, v.drawing, `visitor ${v.id}`);
      animals.set(v.id, guest);
      if (!v.at) {
        flutter = guest;
        continue;
      }
      const week = Math.round(v.at.hill * (weeks.length - 1));
      // Between two days, where no plant is in its way.
      const x = map.edge + map.column * Math.round(1 + v.at.x * 5);
      const y = map.crest(week, x) - (map.sky + week * map.row - ABOVE);
      places.set(v.id, [x, map.crest(week, x)]);
      guest.style.left = `${x.toFixed(1)}px`;
      guest.style.top = `${(y + (v.at.behind ? -1 : 4)).toFixed(1)}px`;
      if (v.at.behind) weeks[week].prepend(guest);
      else weeks[week].querySelector('.hill').after(guest);
      // It comes when the plant that it comes for has grown.
      if (arrive) animate(guest, v.at.behind ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 1200, delay: PLANTING, fill: 'backwards' });
      else if (!built) animate(guest, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    }
    if (!flutter) return;
    land.append(flutter);
    fly(flutter, arrive);
    if (!arrive && !built) animate(flutter, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  }

  /** Where the butterfly sits on a day's plant, and whether that is well: on its flower, away from the other animals. Else it
   *  sits lower, beside the stem, so that it doesn't hide the number of the day behind it. */
  function perch(day, spot) {
    const box = spot.node;
    const top = (HEIGHT[moodOf(spot.mood).plant] - 6) * map.scale;
    const most = spots.has(addDays(day, -7)) ? map.row - 21 - 18 * animal : Infinity;
    const x = box.offsetLeft + box.offsetWidth / 2 + 7;
    const y = box.parentNode.offsetTop + box.offsetTop + box.offsetHeight - 20 - Math.min(top, most);
    const alone = [...places].every(([, [gx, gy]]) => Math.abs(gx - x) > 28 * animal || Math.abs(gy - y) > 26 * animal);
    return { x, y, well: top <= most && alone };
  }
  /** The butterfly flies to one of the plants and sits down there. `from`: it comes from outside, for the first time. */
  function fly(butterfly = animals.get('butterfly'), from = false) {
    if (!butterfly) return;
    const r = random(Date.now() % 1e9);
    const all = [...spots].filter(([, s]) => s.mood).map(([day, s]) => ({ day, mood: s.mood, ...perch(day, s) }));
    if (!all.length) return;
    const well = all.filter((p) => p.well);
    seat = pick(r, well.length ? well : all);
    const { x, y } = seat;
    let was = from ? [-30, map.sky] : [parseFloat(butterfly.style.left) || x, parseFloat(butterfly.style.top) || y];
    const before = butterfly.getAnimations?.() || [];
    if (before.length) {
      // Still in the air: it goes on from where it is.
      const [here, around] = [butterfly.getBoundingClientRect(), land.getBoundingClientRect()];
      was = [here.left + here.width / 2 - around.left, here.top + here.height / 2 - around.top + 12 * animal];
      for (const flight of before) flight.cancel();
    }
    butterfly.style.left = `${x.toFixed(1)}px`;
    butterfly.style.top = `${y.toFixed(1)}px`;
    const [dx, dy] = [was[0] - x, was[1] - y];
    const far = Math.hypot(dx, dy);
    if (far < 1) return;
    const steps = 7;
    const path = Array.from({ length: steps + 1 }, (_, i) => {
      const left = 1 - i / steps;
      const free = i && i < steps ? 1 : 0;
      return { transform: `translate(${(dx * left + free * between(r, -26, 26)).toFixed(1)}px, ${(dy * left - Math.sin(Math.PI * left) * 34 + free * between(r, -18, 12)).toFixed(1)}px) rotate(${free * between(r, -16, 16)}deg)`, easing: 'ease-in-out' };
    });
    const time = Math.min(5200, 1400 + far * 9);
    const mine = seat;
    butterfly.classList.add('flying');
    animate(butterfly, path, { duration: time, easing: 'linear', delay: from ? PLANTING : 0, fill: 'backwards' }).then(() => seat === mine && butterfly.classList.remove('flying'));
  }

  // ---- Motion ----------------------------------------------------------------------------------------------------------

  const sway = (picture, delay = 0, much = 1) => animate(picture, [0, 3.2, -2.4, 1.4, -0.6, 0].map((deg) => ({ transform: `rotate(${deg * much}deg)` })), { duration: 1700, delay, easing: 'ease-in-out' });
  const plants = () => [...spots.values()].filter((s) => s.mood || s.is === 'soil');
  const leftOf = (s) => parseFloat(s.node.style.left);

  /** All plants come up, from one side to the other, and a breeze goes over them. */
  function growAll(way) {
    if (reduced()) return;
    for (const s of plants()) {
      const along = leftOf(s) / map.width;
      const delay = 30 + (way < 0 ? 1 - along : along) * 260 + parseFloat(s.node.parentNode.style.top) * 0.25;
      animate(s.plant, [{ transform: 'scale(0.5, 0)' }, { transform: 'scale(1.04, 1.1)', offset: 0.6 }, { transform: 'none' }], { duration: 480, delay, fill: 'backwards' }).then(() => sway(s.plant, along * 200));
    }
  }

  /** One plant grows from a seed that comes from `from`, a rectangle on the page. The other plants feel it. */
  async function grow(day, from) {
    const s = spots.get(day);
    if (!s?.plant || reduced()) return;
    const mine = s.plant;
    const box = s.node.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.bottom - 20];
    if (from) {
      mine.style.visibility = 'hidden';
      // It falls on open soil, which closes under the plant.
      const bed = picture(BOX, SOIL, 'plant bed planting');
      s.button.prepend(bed);
      if (day !== shown.today) animate(bed, [{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 300 });
      const seed = el('div', { class: 'seed', 'aria-hidden': 'true', style: { left: `${x}px`, top: `${y}px` } });
      document.body.append(seed);
      const [dx, dy] = [from.left + from.width / 2 - x, from.top + from.height / 2 - y];
      const high = -70 - Math.max(dy, 0) * 0.4;
      // Up and over, and down into the soil from above: sideways evenly, up and down like something thrown.
      const arc = Array.from({ length: 13 }, (_, i) => {
        const p = i / 12;
        return { transform: `translate(${(dx * (1 - p)).toFixed(1)}px, ${(dy * (1 - p) + 4 * high * p * (1 - p)).toFixed(1)}px) rotate(${p * 540}deg) scale(${1.3 - 0.4 * p})` };
      });
      await animate(seed, arc, { duration: 560, easing: 'linear' });
      seed.remove();
      mine.style.visibility = '';
      puff(x, y);
      animate(bed, [{ transform: 'none' }, { transform: 'scale(1.1, 0.8)', offset: 0.3 }, { transform: 'scale(0.6, 0)' }], { duration: 500 }).then(() => bed.remove());
      if (mine !== s.plant) return;
    }
    for (const b of mine.querySelectorAll('.bloom')) animate(b, [{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.45 }, { transform: 'scale(1.22)', offset: 0.78 }, { transform: 'scale(1)' }], { duration: 950, easing: 'ease-out' });
    for (const other of plants()) if (other.plant !== mine) sway(other.plant, Math.abs(leftOf(other) - leftOf(s)) * 1.2, 0.8);
    await animate(mine, [{ transform: 'scale(0.4, 0)' }, { transform: 'scale(0.9, 1.12)', offset: 0.5 }, { transform: 'scale(1.05, 0.95)', offset: 0.75 }, { transform: 'none' }], { duration: 850, easing: 'ease-out' });
  }
  function puff(x, y) {
    for (let i = 0; i < 7; i++) {
      const bit = el('i', { class: 'crumb', 'aria-hidden': 'true', style: { left: `${x}px`, top: `${y}px` } });
      document.body.append(bit);
      const [dx, up] = [(i - 3) * 7 + (i % 2) * 3, 12 + ((i * 7) % 5) * 4];
      animate(bit, [{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(${dx * 0.7}px, ${-up}px)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px, 3px)`, opacity: 0 }], { duration: 480, easing: 'ease-out' }).then(() => bit.remove());
    }
  }

  // ---- Using it --------------------------------------------------------------------------------------------------------

  let swiped = 0; // when: the click that some browsers still send isn't one
  land.addEventListener('click', (e) => {
    const day = e.target.closest?.('button.spot')?.dataset.day;
    if (!day || Date.now() - swiped < 400) return;
    const s = spots.get(day);
    if (s.mood) sway(s.plant, 0, 1.6);
    onPick(day);
  });
  if (matchMedia('(hover: hover)').matches) {
    land.addEventListener('pointerover', (e) => {
      const button = e.target.closest?.('button.spot');
      if (e.pointerType !== 'mouse' || !button || button.contains(e.relatedTarget)) return;
      const s = spots.get(button.dataset.day);
      if (s?.mood) sway(s.plant);
    });
  }

  land.addEventListener('keydown', (e) => {
    const day = e.target.dataset?.day;
    if (!day || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      onTurn(e.key === 'PageUp' ? -1 : 1, { focus: true });
      return;
    }
    const days = [...spots].filter(([, s]) => !s.later).map(([d]) => d);
    const i = days.indexOf(day);
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - 7, ArrowDown: i + 7, Home: 0, End: days.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    if (days[to]) focus(days[to], false); // (zoomed in, it may be out of view)
  });
  function tabTo(day) {
    if (at) spots.get(at)?.button.setAttribute('tabindex', '-1');
    at = day;
    if (day) spots.get(day)?.button.setAttribute('tabindex', '0');
  }
  function focus(day = at, still = true) {
    const button = spots.get(day)?.button;
    if (!button) return;
    tabTo(day);
    button.focus({ preventScroll: still });
  }

  // A finger that goes sideways takes the land along, and past a point it goes to the other month.
  let finger = null;
  const letGo = (e) => {
    if (!finger || (e && e.pointerId !== finger.id)) return;
    const { dx, moving } = finger;
    finger = null;
    if (!moving) return;
    swiped = Date.now();
    const back = land.style.transform;
    land.style.transform = '';
    const way = Math.abs(dx) > SWIPE && e?.type === 'pointerup' ? (dx < 0 ? 1 : -1) : 0;
    if (!way || !onTurn(way)) animate(land, [{ transform: back }, { transform: 'none' }], { duration: 250 });
  };
  land.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' && e.isPrimary) finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, moving: false };
  });
  land.addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger?.id) return;
    finger.dx = e.clientX - finger.x;
    if (!finger.moving) {
      if (Math.abs(finger.dx) < 10 || Math.abs(finger.dx) < Math.abs(e.clientY - finger.y) * 1.3) return;
      finger.moving = true;
      land.setPointerCapture?.(e.pointerId);
    }
    land.style.transform = `translateX(${Math.max(-PULL, Math.min(PULL, finger.dx * 0.35)).toFixed(1)}px)`;
  });
  land.addEventListener('pointerup', letGo);
  land.addEventListener('pointercancel', letGo);

  // ---- For the page ----------------------------------------------------------------------------------------------------

  const garden = {
    node,
    grow,
    focus,
    fly: () => fly(),
    /**
     * Show a month: { month, label, today, selected, ready, count, get(day) }. ready: its days are known; count: how many
     * have a plant. way: 1 or -1 when it comes after or before the month that was there; arrive: a new visitor came just now.
     */
    draw(next, { way = 0, arrive = false } = {}) {
      asked = next;
      const { clientWidth: width, clientHeight: height } = node;
      if (!width || !height) return;
      const before = shown;
      shown = next;
      const other = before?.month !== next.month || !size;
      const built = other || before.today !== next.today || size[0] !== width || size[1] !== height;
      const focused = land.contains(document.activeElement) ? document.activeElement.dataset.day : null;
      if (built) {
        size = [width, height];
        build();
      }
      for (const [day, s] of spots) drawDay(day, s);
      drawVisitors({ arrive, built });
      const days = [...spots.keys()].filter((d) => !spots.get(d).later);
      tabTo([focused, next.selected, at, next.today].find((d) => d && days.includes(d)) || days.at(-1) || null);
      if (built && focused) focus();
      // They come up when they are first seen: with the month, or when its days have been read.
      if (next.ready && (other || !before.ready)) growAll(way);
      if (other && way) animate(land, [{ opacity: 0, transform: `translateX(${way * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 300 });
    },
  };
  let waiting = 0;
  new ResizeObserver(() => {
    if (!asked || (size && size[0] === node.clientWidth && size[1] === node.clientHeight)) return;
    cancelAnimationFrame(waiting);
    waiting = requestAnimationFrame(() => garden.draw(asked));
  }).observe(node);
  return garden;
}
