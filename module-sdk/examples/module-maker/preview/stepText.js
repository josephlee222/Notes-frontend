// What runs, in words: an event ("“Add” was pressed"), a step ("change glasses by 1"), and what came of it ("= 4"). Plain, with tests.
import { dateOf, dateText, num, t, tn } from 'notes-kit';
import { describe, findBlock, partTitle } from '../blocks/edit.js';
import { categoryOf } from '../blocks/catalogue.js';
import { screenTitle } from '../ui/screenTitle.js';

/** what: { when, of } of a function that was given to `when`, or { name } of another one. */
export function eventText(project, { when, of, name }) {
  const is = {
    pressed: () => (isEnter(project, of) ? partTitle(project, of, 'pressed') : t('“{name}” was pressed', { name: partTitle(project, of) })),
    edited: () => t('“{name}” was changed', { name: partTitle(project, of) }),
    done: () => t('The time of “{name}” was up', { name: partTitle(project, of) }),
    moved: () => t('A card in “{name}” was moved', { name: partTitle(project, of) }),
    opens: () => (of && project.screens[of] ? t('The screen “{name}” opened', { name: screenTitle(project, of) }) : t('The module opened')),
    changes: () => t('“{name}” changed', { name: of }),
    every: () => (of ? tn(of, 'Every {n} second', 'Every {n} seconds') : t('Time went by')),
    newDay: () => t('A new day began'),
    notesChange: () => t('Notes changed'),
    noteChange: () => t('The note changed'),
  };
  if (Object.hasOwn(is, when)) return is[when]();
  return name ? t('{name}() ran', { name }) : t('Other code ran');
}
const isEnter = (project, name) => partTitle(project, name, 'pressed') !== partTitle(project, name);

/** The block or the line of a step: { text, category: that of the block }. code: the file. */
export function stepText(project, { file, line, block }, code) {
  const found = block && findBlock(project.logic[file.replace(/\.js$/, '')]?.blocks, block);
  return found ? { text: describe(found, project), category: categoryOf(found.type)?.id } : { text: code.split('\n')[line - 1]?.trim() || '' };
}

const MARKS = { true: () => t('Yes'), false: () => t('No') };
const isYes = ({ kind, v }) => (kind === 'nothing' ? false : kind === 'list' || kind === 'thing' ? true : !!v);
/** What came of a step, or '' when there is nothing to say: 'Yes' at an `if`, '12×' at a loop, '= 4' where something was set. */
export function outcome({ kind, value, turns = 0, times = 1 }) {
  if (kind === 'loop') return `${num(turns)}×`;
  const text = value && (kind === 'if' ? MARKS[isYes(value)]() : valueText(value));
  return text || (times > 1 ? `${num(times)}×` : '');
}
function valueText({ kind, v }) {
  const text = {
    nothing: () => t('nothing'),
    yesno: () => MARKS[v](),
    number: () => num(v, { maximumFractionDigits: 6 }),
    list: () => tn(v, '{n} thing', '{n} things'),
    thing: () => v && t('“{words}”', { words: v }),
    text: () => (v === '' ? t('empty') : dateOf(v) ? dateText(v) : t('“{words}”', { words: v.replace(/\s+/g, ' ').trim() })), // (on one line)
  }[kind]();
  return text && `= ${text}`;
}
