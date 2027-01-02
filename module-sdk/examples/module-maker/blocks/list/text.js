import { give, num, one, pick, txt, write } from './make.js';

export const TEXT = [
  { type: 'words', is: 'value', gives: 'text', heading: 'Translatable text', text: '%1', args: [write('TEXT', 'words', 'Hello')], guide: 't', find: 'string translate show', about: 'Can include variables, e.g. {glasses} of {goal}.' },
  { type: 'text', is: 'value', gives: 'text', heading: 'Non-translatable text', text: '%1', args: [write('TEXT', 'text', 'text')], guide: 'blocks-and-code', find: 'string letters', about: 'Same in all languages, e.g. a label name.' },
  { type: 'join', is: 'value', gives: 'text', heading: 'Join and split', grows: 'items', text: 'join', items: txt(''), guide: 'blocks-and-code', find: 'together concatenate plus combine', about: 'Joins values into one text.' },
  { type: 'several', is: 'value', gives: 'text', text: 'for count %1 use singular %2 or plural %3', args: [give('N', 'number', num(3)), write('ONE', 'words', '{n} glass'), write('TEXT', 'words', '{n} glasses')], guide: 'tn', find: 'plural singular count', about: 'Selects singular or plural. {n} is the number.' },
  { type: 'size_of', is: 'value', gives: 'number', text: 'number of %1 in %2', args: [one('HOW', [['length', 'characters'], ['words', 'words']]), give('TEXT', 'text', txt('Hello'))], guide: 'length', find: 'length count characters', about: 'Word count supports all languages.' },
  { type: 'change_case', is: 'value', gives: 'text', text: '%1 %2', args: [give('TEXT', 'text', txt('Hello')), one('HOW', [['upper', 'in uppercase'], ['lower', 'in lowercase'], ['trim', 'trimmed']])], guide: 'upper', find: 'uppercase lowercase trim', about: 'Changes case or removes outer spaces.' },
  { type: 'contains', is: 'value', gives: 'yesno', text: '%1 contains %2', args: [give('IN', 'any', '#any'), give('WHAT', 'any', txt('a'))], guide: 'contains', find: 'includes search find', about: 'Searches text or a list, ignoring case.' },
  { type: 'starts', is: 'value', gives: 'yesno', text: '%1 %2 with %3', args: [give('TEXT', 'text', txt('Hello')), one('HOW', [['startsWith', 'starts'], ['endsWith', 'ends']]), give('WHAT', 'text', txt('H'))], guide: 'blocks-and-code', find: 'begins first last', about: 'Checks how a text starts or ends.' },
  { type: 'replace', is: 'value', gives: 'text', text: 'replace %3 with %2 in %1', args: [give('TEXT', 'text', txt('a-b')), give('TO', 'text', txt(' ')), give('FROM', 'text', txt('-'))], guide: 'replace', find: 'change swap remove', about: 'Replaces all matches.' },
  { type: 'letters', is: 'value', gives: 'text', text: 'characters %1 to %2 of %3', args: [give('FROM', 'number', num(1)), give('TO', 'number', num(3)), give('TEXT', 'text', txt('Hello'))], guide: 'letters', find: 'substring part cut slice', about: 'The first character is 1.' },
  { type: 'split', is: 'value', gives: 'list', text: 'split %1 by %2', args: [give('TEXT', 'text', txt('a, b, c')), give('BY', 'text', txt(','))], guide: 'split', find: 'list separate csv', about: 'Splits text into a list.' },
  { type: 'lines', is: 'value', gives: 'list', text: 'lines of %1', args: [give('TEXT', 'text', txt(''))], guide: 'split', find: 'list rows separate', about: 'Returns a list of lines.' },
  { type: 'join_list', is: 'value', gives: 'text', text: 'join %1 with %2', args: [give('LIST', 'list', '#list'), give('BY', 'text', txt(', '))], guide: 'join', find: 'list together', about: 'Joins a list into one text.' },
];

export const DATES = [
  { type: 'today', is: 'value', gives: 'day', text: 'today', guide: 'today', find: 'date day now', about: 'Returns the current date.' },
  { type: 'day', is: 'value', gives: 'day', text: 'date %1', args: [write('DAY', 'day', '2027-01-01')], guide: 'days', find: 'date calendar', about: 'Returns the selected date.' },
  { type: 'add_days', is: 'value', gives: 'day', text: '%1 days %2 %3', args: [give('N', 'number', num(1)), one('HOW', [['after', 'after'], ['before', 'before']]), give('DAY', 'day', { type: 'today' })], guide: 'addDays', find: 'tomorrow yesterday later earlier next', about: 'Returns a later or earlier date.' },
  { type: 'days_between', is: 'value', gives: 'number', text: 'days from %1 to %2', args: [give('FROM', 'day', { type: 'today' }), give('TO', 'day', { type: 'day', fields: { DAY: '2027-12-31' } })], guide: 'daysBetween', find: 'difference countdown until since', about: 'Returns the days between two dates.' },
  { type: 'is_weekday', is: 'value', gives: 'yesno', text: '%1 is a %2', args: [give('DAY', 'day', { type: 'today' }), one('WHICH', [['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['7', 'Sunday'], ['weekend', 'weekend day'], ['work', 'weekday']])], guide: 'weekdayNumber', find: 'weekend monday', about: 'Checks the day of the week.' },
  { type: 'day_text', is: 'value', gives: 'text', text: 'format %1 as %2', args: [give('DAY', 'day', { type: 'today' }), one('HOW', [['near', 'Today or 30 December'], ['date', '30 Dec 2026'], ['weekday', 'Wednesday'], ['month', 'December']])], guide: 'dateText', find: 'format date name show weekday', about: "Returns a date as text in the user's language." },
  { type: 'day_part', is: 'value', gives: 'number', text: '%1 of %2', args: [one('WHICH', [['day', 'day'], ['month', 'month'], ['year', 'year']]), give('DAY', 'day', { type: 'today' })], guide: 'days', find: 'number date', about: 'Returns part of a date as a number.' },
  { type: 'last_days', is: 'value', gives: 'list', text: 'last %1 days', args: [give('N', 'number', num(7))], guide: 'lastDays', find: 'week history', about: 'Returns a list of dates up to today.' },
  { type: 'hour', is: 'value', gives: 'number', heading: 'Time', text: 'current hour', guide: 'hour', find: 'clock time now', about: 'Returns a number from 0 to 23.' },
  { type: 'time', is: 'value', gives: 'text', text: 'current time', guide: 'timeText', find: 'clock now', about: 'Returns text, e.g. 14:30.' },
  { type: 'now', is: 'value', gives: 'number', text: 'current timestamp', guide: 'now', find: 'clock timestamp time', about: 'Use with “seconds since” to measure elapsed time.' },
  { type: 'since', is: 'value', gives: 'number', text: '%1 since %2', args: [one('UNIT', [['1000', 'seconds'], ['60000', 'minutes'], ['3600000', 'hours']]), give('THEN', 'any', { type: 'now' })], guide: 'now', find: 'stopwatch timer elapsed ago', about: 'Returns the time since a stored timestamp.' },
];

export const FUNCTIONS = [
  { type: 'function', is: 'when', grows: 'inputs', text: 'define function %1', args: [write('NAME', 'name', 'myBlock')], guide: 'blocks-and-code', find: 'define procedure own command', about: 'Creates a reusable block. Press + to add parameters.' },
  { type: 'give_back', is: 'do', text: 'return %1', args: [give('VALUE', 'any', num(0))], guide: 'blocks-and-code', find: 'return result answer', about: 'Ends the function and returns a value.' },
  { type: 'run', is: 'do', grows: 'given', text: 'run %1', args: [pick('NAME', 'function')], guide: 'blocks-and-code', find: 'call function procedure own', about: 'Runs a function. Shared functions work on all screens.' },
  { type: 'result', is: 'value', gives: 'any', grows: 'given', text: 'result of %1', args: [pick('NAME', 'function', { of: 'gives' })], guide: 'blocks-and-code', find: 'call function return own', about: 'Runs a function and returns its result.' },
  { type: 'code', is: 'do', heading: 'Code', text: 'code %1', args: [write('CODE', 'code', "console.log('Hello')")], guide: 'blocks-and-code', find: 'javascript js own', about: 'Runs JavaScript. No imports needed.' },
  { type: 'code_value', is: 'value', gives: 'any', text: 'code %1', args: [write('CODE', 'code', 'Math.PI')], guide: 'blocks-and-code', find: 'javascript js own expression', about: 'Returns the value of a JavaScript expression.' },
];
