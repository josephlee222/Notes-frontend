// All blocks there are, as plain data: what they say, what can be set in them and what they are for. The blocks themselves (editor/define.js), what there is to take
// (toolbox.js), the code they make (write/*.js) and the guide read it, so a new block only has to be described here and given its code. list/make.js says how.
// Everything is English here and goes through t() where it shows.
import { DATA } from './list/data.js';
import { LOGIC, MATHS } from './list/logic.js';
import { MESSAGES, NOTES } from './list/notes.js';
import { DATES, FUNCTIONS, TEXT } from './list/text.js';
import { SCREEN, WHEN } from './list/when.js';

/** color: of the blocks, white words can be read on it. dark: the same in the dark look; dot: beside the name of the category there. */
export const CATEGORIES = [
  { id: 'when', name: 'Events', color: '#9a5b00', dark: '#96590a', dot: '#d18a1f', blocks: WHEN },
  { id: 'screen', name: 'Screen', color: '#1c62b9', dark: '#2464b4', dot: '#5b9be8', blocks: SCREEN },
  { id: 'data', name: 'Variables', color: '#b0400f', dark: '#ad4316', dot: '#e9763f', blocks: DATA },
  { id: 'notes', name: 'Notes', color: '#1b7340', dark: '#207445', dot: '#4caf78', blocks: NOTES },
  { id: 'messages', name: 'Messages', color: '#a1326b', dark: '#a03a6e', dot: '#dd6ea6', blocks: MESSAGES },
  { id: 'logic', name: 'Logic', color: '#5d48b5', dark: '#6350b8', dot: '#9a88ea', blocks: LOGIC },
  { id: 'maths', name: 'Maths', color: '#3a6b70', dark: '#3f7076', dot: '#6fabb2', blocks: MATHS },
  { id: 'text', name: 'Text', color: '#7a4b8f', dark: '#7e5192', dot: '#b583cb', blocks: TEXT },
  { id: 'dates', name: 'Dates', color: '#8a5a2b', dark: '#895c31', dot: '#c29263', blocks: DATES },
  { id: 'functions', name: 'Functions', color: '#8c3f3f', dark: '#904747', dot: '#cf7f7f', blocks: FUNCTIONS },
];

export const BLOCKS = CATEGORIES.flatMap(({ id, blocks }) => blocks.map((block) => ({ ...block, category: id })));
const byType = new Map(BLOCKS.map((block) => [block.type, block]));
/** What there is to know of a block, or undefined. */
export const blockOf = (type) => byType.get(type);
export const categoryOf = (type) => CATEGORIES.find((c) => c.id === byType.get(type)?.category);
/** All args of a block, those of its further lines too. */
export const argsOf = (block) => [...(block.args || []), ...(block.more || []).flatMap(([, args]) => args)];
/** Those with words in them that stand in the block itself. */
export const writtenIn = (block) => argsOf(block).filter((arg) => ['words', 'text'].includes(arg.write) && !arg.time);

/** Blocks that do what an entry is about once something else is chosen in them than at first: entry -> { block: { field: value } }. */
export const CHOSEN = {
  'part.enable': { can_use: { HOW: 'enable' } },
  'part.disable': { can_use: { HOW: 'disable' } },
  'part.pause': { timer_do: { HOW: 'pause' } },
  'part.reset': { timer_do: { HOW: 'reset' } },
  'notes.get': { note_get: { WHAT: 'content' } },
  floor: { round: { HOW: 'floor' } },
  ceil: { round: { HOW: 'ceil' } },
  max: { min_max: { HOW: 'max' }, total: { WHAT: 'max' } },
  min: { min_max: { HOW: 'min' }, total: { WHAT: 'min' } },
  average: { total: { WHAT: 'average' } },
  last: { one_of: { WHICH: 'last' } },
  pick: { one_of: { WHICH: 'pick' } },
  lower: { change_case: { HOW: 'lower' } },
  trim: { change_case: { HOW: 'trim' } },
  words: { size_of: { HOW: 'words' } },
  dateText: { day_text: { HOW: 'date' } },
  dayText: { day_text: { HOW: 'near' } },
  weekday: { day_text: { HOW: 'weekday' } },
};
/** The blocks that do what an entry of the guide is about: blocksFor('toast') is ['say', …]. */
export const blocksFor = (guideId) => [...new Set([...BLOCKS.filter((block) => block.guide === guideId).map((block) => block.type), ...Object.keys(CHOSEN[guideId] || {})])];

/** The words in a block that stands in a gap at first. */
const wordsIn = ({ type, fields = {}, inputs = {} }) => [...writtenIn(blockOf(type)).map(({ field }) => fields[field]), ...Object.values(inputs).flatMap(({ block, shadow }) => wordsIn(block || shadow))];
/** What blocks say at first: “Well done!”. (A letter or two is an example in any language.) */
const startWords = () => BLOCKS.flatMap((b) => [...writtenIn(b).map((arg) => arg.start), ...argsOf(b).flatMap(({ start }) => (start?.type ? wordsIn(start) : []))]).filter((text) => /\p{L}{2}/u.test(text || ''));
/** Every English text of the blocks that goes through t(), for the translations. */
export const blockWords = () => [
  ...new Set([
    ...startWords(),
    ...CATEGORIES.map((c) => c.name),
    ...BLOCKS.flatMap((b) => [b.heading, b.text, b.about, ...(b.more || []).map(([text]) => text), ...argsOf(b).flatMap((a) => (a.options || []).flatMap(([, ...names]) => names))]),
  ]),
].filter((text) => /\p{L}/u.test(String(text || '').replace(/%\d/g, '')));
