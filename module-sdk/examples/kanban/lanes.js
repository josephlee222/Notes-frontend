// The text of a ```kanban code block as a board, and changes to it. Lines starting with "- " are cards, other lines name
// columns:
//
//   To do
//   - Write the plan 📅 2026-12-30
//   - [ ] Book a room
//   Done
//   - [x] Send the invitation
//
// Changes move and edit whole lines, so everything else in the block stays as it was typed.
import { splitDue } from './checklist.js';

const CARD = /^(\s*[-*+]\s+)(?:\[([ xX])\](?:\s+|$))?(.*?)\r?$/;

/** [{ name, line, cards: [{ line, body, text, due, done }] }]. line: null for cards above the first name; done: null for
 *  a card without a checkbox; body: the card's text with its date. */
export function parse(code) {
  const lanes = [];
  (code || '').split('\n').forEach((raw, line) => {
    if (!raw.trim()) return;
    const m = CARD.exec(raw);
    if (!m) {
      lanes.push({ name: raw.trim().replace(/^#+\s*/, '').replace(/:$/, ''), line, cards: [] });
      return;
    }
    if (!lanes.length) lanes.push({ name: null, line: null, cards: [] });
    lanes.at(-1).cards.push({ line, body: m[3].trim(), ...splitDue(m[3]), done: m[2] == null ? null : m[2] !== ' ' });
  });
  return lanes;
}

const edit = (code, fn) => {
  const lines = (code || '').split('\n');
  fn(lines);
  return lines.join('\n');
};
// The line a card goes in to be number `at` of a lane.
const placeIn = (lane, at) => (at < lane.cards.length ? lane.cards[at].line : lane.cards.length ? lane.cards.at(-1).line + 1 : lane.line == null ? 0 : lane.line + 1);
/** Where a line is now that was at `near` in an earlier text: the closest one that says the same, or -1. */
export const lineNow = (code, raw, near) =>
  code.split('\n').reduce((best, l, i) => (l === raw && (best < 0 || Math.abs(i - near) < Math.abs(best - near)) ? i : best), -1);
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/** The card at `line` as number `at` of lane `to` (counted without the card itself). */
export function moveCard(code, line, to, at) {
  const raw = code.split('\n')[line];
  const without = edit(code, (l) => l.splice(line, 1));
  // (Lanes keep their numbers without the card, but one with no name goes when its last card does.)
  const gone = parse(code)[0]?.name == null && parse(without)[0]?.name != null ? 1 : 0;
  const lane = parse(without)[to - gone];
  return edit(without, (l) => l.splice(lane ? placeIn(lane, at) : 0, 0, raw));
}
export const setDone = (code, line, done) => edit(code, (l) => (l[line] = l[line].replace(CARD, (_, mark, _box, text) => `${mark}[${done ? 'x' : ' '}] ${text}`.trimEnd())));
/** A card's text; without text the card goes. */
export const setText = (code, line, text) =>
  edit(code, (l) => (oneLine(text) ? (l[line] = l[line].replace(CARD, (_, mark, box) => `${mark}${box == null ? '' : `[${box}] `}${oneLine(text)}`)) : l.splice(line, 1)));
/** A new card at the end of a lane (the last one when it is gone), with a checkbox when the block uses them. */
export function addCard(code, to, text) {
  const lanes = parse(code);
  if (!lanes.length) return `- ${oneLine(text)}`;
  const lane = lanes[to] || lanes.at(-1);
  const boxes = lanes.some((l) => l.cards.some((c) => c.done != null));
  return edit(code, (l) => l.splice(placeIn(lane, lane.cards.length), 0, `- ${boxes ? '[ ] ' : ''}${oneLine(text)}`));
}
/** The text of the card that said `was` ({ raw, line, body }) in an earlier text, wherever and however it is now: with
 *  its box as it is; as a new card in lane `to` when it is gone. */
export function setTextOf(code, was, to, text) {
  const line = lineNow(code, was.raw, was.line);
  if (line >= 0) return setText(code, line, text);
  const same = parse(code)
    .flatMap((l) => l.cards)
    .filter((c) => c.body === was.body)
    .sort((a, b) => Math.abs(a.line - was.line) - Math.abs(b.line - was.line))[0];
  if (same) return setText(code, same.line, text);
  return oneLine(text) ? addCard(code, to, text) : code;
}
