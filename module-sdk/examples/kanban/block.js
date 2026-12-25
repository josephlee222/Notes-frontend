// A ```kanban code block drawn as a small board. Lines starting with "- " are cards, other lines name columns:
//
//   To do
//   - Write the plan
//   Done
//   - [x] Book a room
import { el } from './board.js';
import { connect, onContext } from './notes-sdk.js';

const board = document.getElementById('board');
let before = null; // the cards drawn last time, to let only new ones move in

function parse(code) {
  const lanes = [];
  for (const raw of code.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const card = /^[-*+]\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(line);
    if (!card) lanes.push({ name: line.replace(/^#+\s*/, '').replace(/:$/, ''), cards: [] });
    else {
      if (!lanes.length) lanes.push({ name: 'Cards', cards: [] });
      lanes.at(-1).cards.push({ text: card[2], done: /x/i.test(card[1] || '') });
    }
  }
  return lanes;
}

function draw({ code = '' }) {
  const seen = new Set();
  const lanes = parse(code).map(({ name, cards }) => {
    const lane = el('section', 'lane');
    const head = el('h2', null, name);
    head.append(el('span', null, String(cards.length)));
    const list = el('ul');
    for (const c of cards) {
      const key = `${name}\n${c.text}`;
      const isNew = before && !before.has(key);
      seen.add(key);
      list.append(el('li', [c.done && 'done', isNew && 'new'].filter(Boolean).join(' '), c.text));
    }
    lane.append(head, cards.length ? list : el('p', null, 'No cards'));
    return lane;
  });
  before = seen;
  board.replaceChildren(...lanes);
}

connect().then(() => onContext(draw));
