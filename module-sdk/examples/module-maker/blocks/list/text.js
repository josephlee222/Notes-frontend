import { give, num, one, pick, txt, write } from './make.js';

export const TEXT = [
  { type: 'words', is: 'value', gives: 'text', heading: "In the person's language", text: '%1', args: [write('TEXT', 'words', 'Hello')], guide: 't', find: 'string translate show', about: 'Words people read, with data: {glasses} of {goal}.' },
  { type: 'text', is: 'value', gives: 'text', heading: 'The same in every language', text: '%1', args: [write('TEXT', 'text', 'text')], guide: 'blocks-and-code', find: 'string letters', about: 'Not translated, such as the name of a label.' },
  { type: 'join', is: 'value', gives: 'text', heading: 'Put together and taken apart', grows: 'items', text: 'join', items: txt(''), guide: 'blocks-and-code', find: 'together concatenate plus combine', about: 'Several values as one text.' },
  { type: 'several', is: 'value', gives: 'text', text: 'for the number %1 say %2 or %3', args: [give('N', 'number', num(3)), write('ONE', 'words', '{n} glass'), write('TEXT', 'words', '{n} glasses')], guide: 'tn', find: 'plural singular count', about: 'The right words for a number. {n} is the number.' },
  { type: 'size_of', is: 'value', gives: 'number', text: 'how many %1 in %2', args: [one('HOW', [['length', 'letters'], ['words', 'words']]), give('TEXT', 'text', txt('Hello'))], guide: 'length', find: 'length count characters', about: 'Words are counted in every language.' },
  { type: 'change_case', is: 'value', gives: 'text', text: '%1 %2', args: [give('TEXT', 'text', txt('Hello')), one('HOW', [['upper', 'in capitals'], ['lower', 'in small letters'], ['trim', 'without spaces around it']])], guide: 'upper', find: 'uppercase lowercase trim', about: 'The same text, written in another way.' },
  { type: 'contains', is: 'value', gives: 'yesno', text: '%1 has %2 in it', args: [give('IN', 'any', '#any'), give('WHAT', 'any', txt('a'))], guide: 'contains', find: 'includes search find', about: 'In a text or a list. Capitals do not matter.' },
  { type: 'starts', is: 'value', gives: 'yesno', text: '%1 %2 with %3', args: [give('TEXT', 'text', txt('Hello')), one('HOW', [['startsWith', 'starts'], ['endsWith', 'ends']]), give('WHAT', 'text', txt('H'))], guide: 'blocks-and-code', find: 'begins first last', about: 'Whether a text begins or ends like this.' },
  { type: 'replace', is: 'value', gives: 'text', text: '%1 with %2 in place of %3', args: [give('TEXT', 'text', txt('a-b')), give('TO', 'text', txt(' ')), give('FROM', 'text', txt('-'))], guide: 'replace', find: 'change swap remove', about: 'Everywhere in the text.' },
  { type: 'letters', is: 'value', gives: 'text', text: 'letters %1 to %2 of %3', args: [give('FROM', 'number', num(1)), give('TO', 'number', num(3)), give('TEXT', 'text', txt('Hello'))], guide: 'letters', find: 'substring part cut slice', about: 'The first letter is 1.' },
  { type: 'split', is: 'value', gives: 'list', text: '%1 cut at %2', args: [give('TEXT', 'text', txt('a, b, c')), give('BY', 'text', txt(','))], guide: 'split', find: 'list separate csv', about: 'Makes a list of a text.' },
  { type: 'lines', is: 'value', gives: 'list', text: 'the lines of %1', args: [give('TEXT', 'text', txt(''))], guide: 'split', find: 'list rows separate', about: 'Each line of a text, as a list.' },
  { type: 'join_list', is: 'value', gives: 'text', text: '%1 as one text with %2 between', args: [give('LIST', 'list', '#list'), give('BY', 'text', txt(', '))], guide: 'join', find: 'list together', about: 'Makes one text of a list.' },
];

export const DATES = [
  { type: 'today', is: 'value', gives: 'day', text: 'today', guide: 'today', find: 'date day now', about: 'The day it is.' },
  { type: 'day', is: 'value', gives: 'day', text: 'day %1', args: [write('DAY', 'day', '2027-01-01')], guide: 'days', find: 'date calendar', about: 'A day of your choice.' },
  { type: 'add_days', is: 'value', gives: 'day', text: '%1 days %2 %3', args: [give('N', 'number', num(1)), one('HOW', [['after', 'after'], ['before', 'before']]), give('DAY', 'day', { type: 'today' })], guide: 'addDays', find: 'tomorrow yesterday later earlier next', about: 'So many days later or earlier.' },
  { type: 'days_between', is: 'value', gives: 'number', text: 'days from %1 to %2', args: [give('FROM', 'day', { type: 'today' }), give('TO', 'day', { type: 'day', fields: { DAY: '2027-12-31' } })], guide: 'daysBetween', find: 'difference countdown until since', about: 'How many days there are from one to the other.' },
  { type: 'is_weekday', is: 'value', gives: 'yesno', text: '%1 is a %2', args: [give('DAY', 'day', { type: 'today' }), one('WHICH', [['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['7', 'Sunday'], ['weekend', 'day of the weekend'], ['work', 'day of the week']])], guide: 'weekdayNumber', find: 'weekend monday', about: 'Whether a day is this day of the week.' },
  { type: 'day_text', is: 'value', gives: 'text', text: '%1 written as %2', args: [give('DAY', 'day', { type: 'today' }), one('HOW', [['near', 'Today or 30 December'], ['date', '30 Dec 2026'], ['weekday', 'Wednesday'], ['month', 'December']])], guide: 'dateText', find: 'format date name show weekday', about: 'A day as people write it, in their language.' },
  { type: 'day_part', is: 'value', gives: 'number', text: 'the %1 of %2', args: [one('WHICH', [['day', 'day'], ['month', 'month'], ['year', 'year']]), give('DAY', 'day', { type: 'today' })], guide: 'days', find: 'number date', about: 'A part of a day, as a number.' },
  { type: 'last_days', is: 'value', gives: 'list', text: 'the last %1 days', args: [give('N', 'number', num(7))], guide: 'lastDays', find: 'week history', about: 'A list of days with today at the end.' },
  { type: 'hour', is: 'value', gives: 'number', heading: 'Time', text: 'the hour it is', guide: 'hour', find: 'clock time now', about: 'The hour of now, from 0 to 23.' },
  { type: 'time', is: 'value', gives: 'text', text: 'the time it is', guide: 'timeText', find: 'clock now', about: 'The time of now as it is written, such as 14:30.' },
  { type: 'now', is: 'value', gives: 'number', text: 'this moment', guide: 'now', find: 'clock timestamp time', about: 'For “seconds since”, to see how long ago it was.' },
  { type: 'since', is: 'value', gives: 'number', text: '%1 since %2', args: [one('UNIT', [['1000', 'seconds'], ['60000', 'minutes'], ['3600000', 'hours']]), give('THEN', 'any', { type: 'now' })], guide: 'now', find: 'stopwatch timer elapsed ago', about: 'Since a time that you kept with “this moment”.' },
];

export const FUNCTIONS = [
  { type: 'function', is: 'when', grows: 'inputs', text: 'to do %1', args: [write('NAME', 'name', 'myBlock')], guide: 'blocks-and-code', find: 'define procedure own command', about: 'Runs wherever you use it. Plus gives it values.' },
  { type: 'give_back', is: 'do', text: 'give back %1', args: [give('VALUE', 'any', num(0))], guide: 'blocks-and-code', find: 'return result answer', about: 'Ends your own block. This is what comes out.' },
  { type: 'run', is: 'do', grows: 'given', text: 'do %1', args: [pick('NAME', 'function')], guide: 'blocks-and-code', find: 'call function procedure own', about: 'Your own block. Every screen has the shared ones.' },
  { type: 'result', is: 'value', gives: 'any', grows: 'given', text: 'what comes of %1', args: [pick('NAME', 'function', { of: 'gives' })], guide: 'blocks-and-code', find: 'call function return own', about: 'Runs your own block and takes what it gives back.' },
  { type: 'code', is: 'do', heading: 'Code', text: 'code %1', args: [write('CODE', 'code', "console.log('Hello')")], guide: 'blocks-and-code', find: 'javascript js own', about: 'Your own JavaScript. No imports needed.' },
  { type: 'code_value', is: 'value', gives: 'any', text: 'code %1', args: [write('CODE', 'code', 'Math.PI')], guide: 'blocks-and-code', find: 'javascript js own expression', about: 'A value from JavaScript of your own.' },
];
