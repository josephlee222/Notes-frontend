import { give, inside, num, one, txt, write } from './make.js';

export const LOGIC = [
  { type: 'if', is: 'do', grows: 'if', text: 'if %1', args: [give('IF0', 'yesno')], more: [['%1', [inside('DO0')]]], guide: 'blocks-and-code', find: 'condition else otherwise when', about: 'Press + to add “else” or “else if”.' },
  { type: 'compare', is: 'value', gives: 'yesno', text: '%1 %2 %3', args: [give('A', 'any', num(0)), one('OP', [['=', '=', 'is'], ['!=', '≠', "isn't"], ['<', '<', 'is less than'], ['<=', '≤', 'is at most'], ['>', '>', 'is more than'], ['>=', '≥', 'is at least']]), give('B', 'any', num(0))], guide: 'blocks-and-code', find: 'equal is less more greater than same', about: 'Compares numbers, dates or text.' },
  { type: 'and_or', is: 'value', gives: 'yesno', text: '%1 %2 %3', args: [give('A', 'yesno'), one('OP', [['and', 'and'], ['or', 'or']]), give('B', 'yesno')], guide: 'blocks-and-code', find: 'both either', about: 'And: both. Or: at least one.' },
  { type: 'not', is: 'value', gives: 'yesno', text: 'not %1', args: [give('A', 'yesno')], guide: 'blocks-and-code', find: 'opposite', about: 'Reverses a condition.' },
  { type: 'yes_no', is: 'value', gives: 'yesno', text: '%1', args: [one('YES', [['true', 'yes'], ['false', 'no']])], guide: 'blocks-and-code', find: 'true false on off', about: 'Yes or no.' },
  { type: 'either', is: 'value', gives: 'any', text: 'if %1 then %2 else %3', args: [give('IF', 'yesno'), give('A', 'any', txt('')), give('B', 'any', txt(''))], guide: 'if', find: 'condition choose otherwise', about: 'Returns one of two values by condition.' },
  { type: 'nothing', is: 'value', gives: 'any', text: 'nothing', guide: 'blocks-and-code', find: 'null none empty', about: 'No value, e.g. from a closed dialog.' },

  { type: 'repeat', is: 'do', heading: 'Loops', text: 'repeat %1 times', args: [give('N', 'number', num(3))], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop again', about: 'Repeats the blocks inside.' },
  { type: 'for_each', is: 'do', text: 'for each %1 in %2', args: [write('VAR', 'name', 'item'), give('LIST', 'list', '#list')], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop every all', about: 'The variable holds the current item.' },
  { type: 'count_up', is: 'do', text: 'count with %1 from %2 to %3', args: [write('VAR', 'name', 'i'), give('FROM', 'number', num(1)), give('TO', 'number', num(10))], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop for numbers', about: 'Includes both numbers.' },
  { type: 'while', is: 'do', text: 'repeat %1 %2', args: [one('HOW', [['while', 'while'], ['until', 'until']]), give('TEST', 'yesno')], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop until', about: 'Never ends unless the condition changes.' },
  { type: 'leave_loop', is: 'do', text: '%1', args: [one('HOW', [['break', 'exit loop'], ['continue', 'skip to next item']])], guide: 'blocks-and-code', find: 'break continue loop end skip', about: 'Ends the loop or its current iteration.' },
  { type: 'wait', is: 'do', heading: 'More', text: 'wait %1 seconds', args: [give('N', 'number', num(1))], guide: 'blocks-and-code', find: 'sleep pause delay time later', about: 'Delays the blocks below.' },
  { type: 'stop', is: 'do', text: 'stop here', guide: 'blocks-and-code', find: 'end return leave quit', about: 'Skips all remaining blocks.' },
  { type: 'try', is: 'do', text: 'try', more: [['%1', [inside('DO')]], ['on error', []], ['%1', [inside('ELSE')]]], guide: 'error-codes', find: 'catch error wrong fail', about: 'Runs the second part if the first fails.' },
  { type: 'went_wrong', is: 'value', gives: 'text', text: 'error message', guide: 'trouble', find: 'error message catch', about: 'Returns a readable error. Only works in “on error”.' },
];

export const MATHS = [
  { type: 'number', is: 'value', gives: 'number', text: '%1', args: [write('NUM', 'number', 0)], guide: 'blocks-and-code', find: 'digit', about: 'A number.' },
  { type: 'maths', is: 'value', gives: 'number', text: '%1 %2 %3', args: [give('A', 'number', num(1)), one('OP', [['+', '+'], ['-', '−'], ['*', '×'], ['/', '÷'], ['%', 'mod'], ['**', 'to the power of']]), give('B', 'number', num(1))], guide: 'blocks-and-code', find: 'plus minus times divided add subtract multiply modulo power', about: 'Calculates with two numbers.' },
  { type: 'sum', is: 'value', gives: 'any', text: 'formula %1', args: [write('SUM', 'sum', '1 + 1')], guide: 'sums-in-texts', find: 'formula expression calculate', about: 'Calculates with variables, e.g. goal - glasses.' },
  { type: 'round', is: 'value', gives: 'number', text: '%1 %2', args: [give('A', 'number', num(3.14)), one('HOW', [['round', 'rounded'], ['floor', 'rounded down'], ['ceil', 'rounded up']])], guide: 'round', find: 'whole integer floor ceiling', about: 'Rounds to a whole number.' },
  { type: 'round_to', is: 'value', gives: 'number', text: 'round %1 to %2 decimals', args: [give('A', 'number', num(3.14)), give('DIGITS', 'number', num(1))], guide: 'round', find: 'decimals comma point', about: 'Rounds to a number of decimal places.' },
  { type: 'of_number', is: 'value', gives: 'number', text: '%1 of %2', args: [one('HOW', [['abs', 'absolute value'], ['minus', 'opposite'], ['sqrt', 'square root']]), give('A', 'number', num(9))], guide: 'abs', find: 'absolute negative root', about: 'Calculates with one number.' },
  { type: 'min_max', is: 'value', gives: 'number', text: '%1 of %2 and %3', args: [one('HOW', [['min', 'minimum'], ['max', 'maximum']]), give('A', 'number', num(1)), give('B', 'number', num(2))], guide: 'min', find: 'minimum maximum less more', about: 'Returns the smaller or larger number.' },
  { type: 'clamp', is: 'value', gives: 'number', text: 'limit %1 between %2 and %3', args: [give('A', 'number', num(50)), give('LOW', 'number', num(0)), give('HIGH', 'number', num(100))], guide: 'clamp', find: 'limit between range', about: 'Keeps a number within a range.' },
  { type: 'chance', is: 'value', gives: 'number', text: 'random number from %1 to %2', args: [give('FROM', 'number', num(1)), give('TO', 'number', num(6))], guide: 'random', find: 'random dice luck', about: 'Returns a whole number, limits included.' },
  { type: 'is_number', is: 'value', gives: 'yesno', text: '%1 is %2', args: [give('A', 'number', num(2)), one('HOW', [['even', 'even'], ['odd', 'odd'], ['whole', 'whole'], ['positive', 'positive'], ['negative', 'negative']])], guide: 'blocks-and-code', find: 'even odd check positive negative', about: 'Checks a property of a number.' },
  { type: 'share', is: 'value', gives: 'text', text: '%1 as percentage of %2', args: [give('A', 'number', num(5)), give('B', 'number', num(8))], guide: 'percent', find: '% percentage part', about: 'Returns text: 5 out of 8 is 63%.' },
  { type: 'to_number', is: 'value', gives: 'number', text: 'convert %1 to number', args: [give('A', 'any', txt('12'))], guide: 'number', find: 'convert parse text', about: "Returns 0 if the text isn't a number." },
];

