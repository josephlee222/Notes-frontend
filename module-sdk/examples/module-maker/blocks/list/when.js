import { give, one, pick, write } from './make.js';

export const WHEN = [
  { type: 'when_pressed', is: 'when', text: 'when %1 is pressed', args: [pick('PART', 'part', { of: 'pressed' })], guide: 'when.pressed', find: 'click tap button key enter', about: '“item” is the pressed list item.' },
  { type: 'when_edited', is: 'when', text: 'when %1 is changed', args: [pick('PART', 'part', { of: 'edited' })], guide: 'when.edited', find: 'input typed switched field', about: '“value” is the new value.' },
  { type: 'when_done', is: 'when', text: 'when timer %1 ends', args: [pick('PART', 'part', { of: 'done' })], guide: 'when.done', find: 'timer end over countdown finished alarm', about: 'Also runs if the timer ended while closed.' },
  { type: 'when_moved', is: 'when', text: 'when a card in %1 is moved', args: [pick('PART', 'part', { of: 'moved' })], guide: 'when.moved', find: 'board drag drop column', about: '“item” is the card, “value” the new column, “before” the old column.' },
  { type: 'when_opens', is: 'when', text: 'when this screen opens', guide: 'when.opens', find: 'start load show', about: 'Runs every time.' },
  { type: 'when_starts', is: 'when', text: 'when the module opens', guide: 'when.opens', find: 'start load begin', about: 'Runs once.' },
  { type: 'when_changes', is: 'when', text: 'when variable %1 changes', args: [pick('DATA', 'data')], guide: 'when.changes', find: 'data update', about: '“before” is the previous value.' },
  { type: 'when_new_day', is: 'when', text: 'when a new day starts', guide: 'when.newDay', find: 'midnight daily morning', about: 'Runs once a day, on first open.' },
  { type: 'when_every', is: 'when', text: 'every %1 %2', args: [write('N', 'number', 5, { min: 1 }), one('UNIT', [['s', 'seconds'], ['m', 'minutes'], ['h', 'hours']])], guide: 'when.every', find: 'timer clock repeat interval', about: 'Runs only while the module is visible.' },
  { type: 'when_notes_change', is: 'when', text: 'when notes change', guide: 'when.notesChange', find: 'events', about: 'Includes changes by other devices and users.' },
  { type: 'when_note_change', is: 'when', text: 'when the current note changes', guide: 'when.noteChange', find: 'panel open', about: 'Side panel and Note menu only. Also runs on open.' },
];

export const SCREEN = [
  { type: 'go', is: 'do', text: 'go to screen %1', args: [pick('SCREEN', 'screen')], guide: 'go', find: 'open page navigate', about: 'Opens another screen.' },
  { type: 'go_with', is: 'do', text: 'go to screen %1 with %2', args: [pick('SCREEN', 'screen'), give('THING', 'any', '#item')], guide: 'go', find: 'open page navigate pass details', about: 'Opens a screen and passes a value.' },
  { type: 'back', is: 'do', text: 'go back', guide: 'back', find: 'close return', about: 'Opens the previous screen.' },
  { type: 'given', is: 'value', gives: 'any', text: 'value passed to this screen', guide: 'given', find: 'passed brought along', about: 'Returns the value from “go to screen … with”.' },
  { type: 'is_screen', is: 'value', gives: 'yesno', text: 'screen %1 is open', args: [pick('SCREEN', 'screen')], guide: 'screen', find: 'current name', about: 'Checks whether a screen is open.' },
  { type: 'close', is: 'do', text: 'close this window', guide: 'ui.close', find: 'panel dialog end finish', about: 'Closes a side panel or note menu window.' },
  { type: 'show', is: 'do', heading: 'Components', text: 'show %1', args: [pick('PART', 'part')], guide: 'part.show', find: 'visible appear', about: 'Shows a hidden component.' },
  { type: 'hide', is: 'do', text: 'hide %1', args: [pick('PART', 'part')], guide: 'part.hide', find: 'invisible remove', about: 'Hides a component.' },
  { type: 'can_use', is: 'do', text: 'set %1 to %2', args: [pick('PART', 'part', { of: 'used' }), one('HOW', [['enable', 'enabled'], ['disable', 'disabled']])], guide: 'part.disable', find: 'enable disable grey lock', about: 'Enables or disables a component.' },
  { type: 'set_prop', is: 'do', text: 'set %1 of %2 to %3', args: [pick('PROP', 'prop'), pick('PART', 'part', { of: 'props' }), give('VALUE', 'any', '#prop')], guide: 'part.set', find: 'text label change property', about: 'Changes a component property, e.g. its text.' },
  { type: 'set_look', is: 'do', text: 'set style of %1 to %2', args: [pick('PART', 'part', { of: 'looks' }), pick('LOOK', 'look')], guide: 'part.set', find: 'style size colour property', about: 'Changes the style of a component.' },
  { type: 'value_of', is: 'value', gives: 'any', text: 'value of %1', args: [pick('PART', 'part', { of: 'value' })], guide: 'part.value', find: 'field input typed filled', about: 'Returns the current value of a component.' },
  { type: 'set_value', is: 'do', text: 'set value of %1 to %2', args: [pick('PART', 'part', { of: 'edited' }), give('VALUE', 'any', { type: 'text', fields: { TEXT: '' } })], guide: 'part.value', find: 'field input clear empty', about: 'Empty text clears the field.' },
  { type: 'focus', is: 'do', text: 'set focus to %1', args: [pick('PART', 'part', { of: 'edited' })], guide: 'part.focus', find: 'keyboard type select', about: 'Places the cursor in a field.' },
  { type: 'timer_do', is: 'do', text: '%2 timer %1', args: [pick('PART', 'part', { of: 'timer' }), one('HOW', [['start', 'start'], ['pause', 'pause'], ['reset', 'reset']])], guide: 'part.start', find: 'countdown stopwatch begin stop restart reset', about: 'Starts, pauses or resets a timer.' },
  { type: 'open_tab', is: 'do', text: 'open tab %1', args: [pick('PART', 'part', { of: 'tab' })], guide: 'part.open', find: 'tabs page switch show', about: 'Switches to a tab.' },
];
