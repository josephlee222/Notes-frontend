import { give, one, pick, write } from './make.js';

export const WHEN = [
  { type: 'when_pressed', is: 'when', text: 'when %1 is pressed', args: [pick('PART', 'part', { of: 'pressed' })], guide: 'when.pressed', find: 'click tap button key enter', about: 'In a list, “item” is the thing that was pressed.' },
  { type: 'when_edited', is: 'when', text: 'when %1 is changed', args: [pick('PART', 'part', { of: 'edited' })], guide: 'when.edited', find: 'input typed switched field', about: '“value” is what it is now.' },
  { type: 'when_done', is: 'when', text: 'when the time of %1 is up', args: [pick('PART', 'part', { of: 'done' })], guide: 'when.done', find: 'timer end over countdown finished alarm', about: 'Also when it ended while the module was closed.' },
  { type: 'when_moved', is: 'when', text: 'when a card in %1 is moved', args: [pick('PART', 'part', { of: 'moved' })], guide: 'when.moved', find: 'board drag drop column', about: '“item” is the card, “value” its column now, “before” the old one.' },
  { type: 'when_opens', is: 'when', text: 'when this screen opens', guide: 'when.opens', find: 'start load show', about: 'Each time.' },
  { type: 'when_starts', is: 'when', text: 'when the module opens', guide: 'when.opens', find: 'start load begin', about: 'Once.' },
  { type: 'when_changes', is: 'when', text: 'when %1 changes', args: [pick('DATA', 'data')], guide: 'when.changes', find: 'data update', about: '“before” is what it was.' },
  { type: 'when_new_day', is: 'when', text: 'when a new day starts', guide: 'when.newDay', find: 'midnight daily morning', about: 'Once a day, when the module is first opened.' },
  { type: 'when_every', is: 'when', text: 'every %1 %2', args: [write('N', 'number', 5, { min: 1 }), one('UNIT', [['s', 'seconds'], ['m', 'minutes'], ['h', 'hours']])], guide: 'when.every', find: 'timer clock repeat interval', about: 'Only while the module can be seen.' },
  { type: 'when_notes_change', is: 'when', text: 'when notes change', guide: 'when.notesChange', find: 'events', about: 'Also on other devices, or by other people.' },
  { type: 'when_note_change', is: 'when', text: 'when the note beside this changes', guide: 'when.noteChange', find: 'panel open', about: "For a panel or a note's menu. Also runs at the start." },
];

export const SCREEN = [
  { type: 'go', is: 'do', text: 'go to screen %1', args: [pick('SCREEN', 'screen')], guide: 'go', find: 'open page navigate', about: 'Opens another screen.' },
  { type: 'go_with', is: 'do', text: 'go to screen %1 with %2', args: [pick('SCREEN', 'screen'), give('THING', 'any', '#item')], guide: 'go', find: 'open page navigate pass details', about: 'Opens a screen and brings something along.' },
  { type: 'back', is: 'do', text: 'go back', guide: 'back', find: 'close return', about: 'Goes back to the screen before this one.' },
  { type: 'given', is: 'value', gives: 'any', text: 'what this screen was given', guide: 'given', find: 'passed brought along', about: 'What “go to screen … with” brought along.' },
  { type: 'is_screen', is: 'value', gives: 'yesno', text: '%1 is showing', args: [pick('SCREEN', 'screen')], guide: 'screen', find: 'current name', about: 'Whether this is the screen that shows.' },
  { type: 'close', is: 'do', text: 'close this window', guide: 'ui.close', find: 'panel dialog end finish', about: "Closes a side panel, or the window of a note's menu." },
  { type: 'show', is: 'do', heading: 'Parts', text: 'show %1', args: [pick('PART', 'part')], guide: 'part.show', find: 'visible appear', about: 'Shows a part that was hidden.' },
  { type: 'hide', is: 'do', text: 'hide %1', args: [pick('PART', 'part')], guide: 'part.hide', find: 'invisible remove', about: 'Hides a part until it is shown again.' },
  { type: 'can_use', is: 'do', text: '%1 %2', args: [pick('PART', 'part', { of: 'used' }), one('HOW', [['enable', 'can be used'], ['disable', "can't be used"]])], guide: 'part.disable', find: 'enable disable grey lock', about: 'Whether a part can be pressed or filled in.' },
  { type: 'set_prop', is: 'do', text: 'set %1 of %2 to %3', args: [pick('PROP', 'prop'), pick('PART', 'part', { of: 'props' }), give('VALUE', 'any', '#prop')], guide: 'part.set', find: 'text label change property', about: 'Changes something of a part, such as its text.' },
  { type: 'set_look', is: 'do', text: 'give %1 the look %2', args: [pick('PART', 'part', { of: 'looks' }), pick('LOOK', 'look')], guide: 'part.set', find: 'style size colour property', about: 'Changes how a part looks.' },
  { type: 'value_of', is: 'value', gives: 'any', text: 'what is in %1', args: [pick('PART', 'part', { of: 'value' })], guide: 'part.value', find: 'field input typed filled', about: 'What is filled in or chosen there now.' },
  { type: 'set_value', is: 'do', text: 'fill in %2 in %1', args: [pick('PART', 'part', { of: 'edited' }), give('VALUE', 'any', { type: 'text', fields: { TEXT: '' } })], guide: 'part.value', find: 'field input clear empty', about: 'An empty text clears it.' },
  { type: 'focus', is: 'do', text: 'put the cursor in %1', args: [pick('PART', 'part', { of: 'edited' })], guide: 'part.focus', find: 'keyboard type select', about: 'The person can type there at once.' },
  { type: 'timer_do', is: 'do', text: '%2 the timer %1', args: [pick('PART', 'part', { of: 'timer' }), one('HOW', [['start', 'start'], ['pause', 'pause'], ['reset', 'set back']])], guide: 'part.start', find: 'countdown stopwatch begin stop restart reset', about: 'Starts, pauses or resets a timer.' },
  { type: 'open_tab', is: 'do', text: 'open the tab %1', args: [pick('PART', 'part', { of: 'tab' })], guide: 'part.open', find: 'tabs page switch show', about: 'Shows this tab.' },
];
