import { give, inside, num, one, txt, write } from './make.js';

export const LOGIC = [
  { type: 'if', is: 'do', grows: 'if', text: 'if %1', args: [give('IF0', 'yesno')], more: [['%1', [inside('DO0')]]], guide: 'blocks-and-code', find: 'condition else otherwise when', about: 'Plus adds “else” and “else if”.' },
  { type: 'compare', is: 'value', gives: 'yesno', text: '%1 %2 %3', args: [give('A', 'any', num(0)), one('OP', [['=', '=', 'is'], ['!=', '≠', "isn't"], ['<', '<', 'is less than'], ['<=', '≤', 'is at most'], ['>', '>', 'is more than'], ['>=', '≥', 'is at least']]), give('B', 'any', num(0))], guide: 'blocks-and-code', find: 'equal is less more greater than same', about: 'Compares two values. Days and texts can be compared, too.' },
  { type: 'and_or', is: 'value', gives: 'yesno', text: '%1 %2 %3', args: [give('A', 'yesno'), one('OP', [['and', 'and'], ['or', 'or']]), give('B', 'yesno')], guide: 'blocks-and-code', find: 'both either', about: 'And: both. Or: at least one.' },
  { type: 'not', is: 'value', gives: 'yesno', text: 'not %1', args: [give('A', 'yesno')], guide: 'blocks-and-code', find: 'opposite', about: 'Yes when this is not so.' },
  { type: 'yes_no', is: 'value', gives: 'yesno', text: '%1', args: [one('YES', [['true', 'yes'], ['false', 'no']])], guide: 'blocks-and-code', find: 'true false on off', about: 'Yes or no.' },
  { type: 'either', is: 'value', gives: 'any', text: 'if %1 then %2 else %3', args: [give('IF', 'yesno'), give('A', 'any', txt('')), give('B', 'any', txt(''))], guide: 'if', find: 'condition choose otherwise', about: 'The first value if this is so, and the second if not.' },
  { type: 'nothing', is: 'value', gives: 'any', text: 'nothing', guide: 'blocks-and-code', find: 'null none empty', about: 'Such as the answer to a closed question.' },

  { type: 'repeat', is: 'do', heading: 'Again and again', text: 'repeat %1 times', args: [give('N', 'number', num(3))], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop again', about: 'Does what is inside so many times.' },
  { type: 'for_each', is: 'do', text: 'for each %1 in %2', args: [write('VAR', 'name', 'item'), give('LIST', 'list', '#list')], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop every all', about: 'The name stands for the one whose turn it is.' },
  { type: 'count_up', is: 'do', text: 'count with %1 from %2 to %3', args: [write('VAR', 'name', 'i'), give('FROM', 'number', num(1)), give('TO', 'number', num(10))], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop for numbers', about: 'Both numbers included.' },
  { type: 'while', is: 'do', text: 'repeat %1 %2', args: [one('HOW', [['while', 'as long as'], ['until', 'until']]), give('TEST', 'yesno')], more: [['%1', [inside('DO')]]], guide: 'blocks-and-code', find: 'loop until', about: 'Something inside has to change it, or it never ends.' },
  { type: 'leave_loop', is: 'do', text: '%1', args: [one('HOW', [['break', 'stop repeating'], ['continue', 'go on with the next one']])], guide: 'blocks-and-code', find: 'break continue loop end skip', about: 'Only inside something that repeats.' },
  { type: 'wait', is: 'do', heading: 'More', text: 'wait %1 seconds', args: [give('N', 'number', num(1))], guide: 'blocks-and-code', find: 'sleep pause delay time later', about: 'The blocks after it run that much later.' },
  { type: 'stop', is: 'do', text: 'stop here', guide: 'blocks-and-code', find: 'end return leave quit', about: 'Nothing of what comes after this runs.' },
  { type: 'try', is: 'do', text: 'try', more: [['%1', [inside('DO')]], ['if it fails', []], ['%1', [inside('ELSE')]]], guide: 'error-codes', find: 'catch error wrong fail', about: 'When the first part goes wrong, the second runs.' },
  { type: 'went_wrong', is: 'value', gives: 'text', text: 'what went wrong', guide: 'trouble', find: 'error message catch', about: 'In “if it fails”: what happened, in words for people.' },
];

export const MATHS = [
  { type: 'number', is: 'value', gives: 'number', text: '%1', args: [write('NUM', 'number', 0)], guide: 'blocks-and-code', find: 'digit', about: 'A number.' },
  { type: 'maths', is: 'value', gives: 'number', text: '%1 %2 %3', args: [give('A', 'number', num(1)), one('OP', [['+', '+'], ['-', '−'], ['*', '×'], ['/', '÷'], ['%', 'rest of ÷'], ['**', 'to the power of']]), give('B', 'number', num(1))], guide: 'blocks-and-code', find: 'plus minus times divided add subtract multiply modulo power', about: 'Calculates with two numbers.' },
  { type: 'sum', is: 'value', gives: 'any', text: 'sum %1', args: [write('SUM', 'sum', '1 + 1')], guide: 'sums-in-texts', find: 'formula expression calculate', about: 'With the names of data, such as goal - glasses.' },
  { type: 'round', is: 'value', gives: 'number', text: '%1 %2', args: [give('A', 'number', num(3.14)), one('HOW', [['round', 'rounded'], ['floor', 'rounded down'], ['ceil', 'rounded up']])], guide: 'round', find: 'whole integer floor ceiling', about: 'The whole number that is nearest, below or above.' },
  { type: 'round_to', is: 'value', gives: 'number', text: 'round %1 to %2 digits', args: [give('A', 'number', num(3.14)), give('DIGITS', 'number', num(1))], guide: 'round', find: 'decimals comma point', about: 'Rounds and keeps so many digits after the point.' },
  { type: 'of_number', is: 'value', gives: 'number', text: '%1 of %2', args: [one('HOW', [['abs', 'the distance from 0'], ['minus', 'the opposite'], ['sqrt', 'the square root']]), give('A', 'number', num(9))], guide: 'abs', find: 'absolute negative root', about: '-5 becomes 5, 5 becomes -5, or 9 becomes 3.' },
  { type: 'min_max', is: 'value', gives: 'number', text: '%1 of %2 and %3', args: [one('HOW', [['min', 'the smaller'], ['max', 'the bigger']]), give('A', 'number', num(1)), give('B', 'number', num(2))], guide: 'min', find: 'minimum maximum less more', about: 'One of two numbers.' },
  { type: 'clamp', is: 'value', gives: 'number', text: '%1 but not under %2 and not over %3', args: [give('A', 'number', num(50)), give('LOW', 'number', num(0)), give('HIGH', 'number', num(100))], guide: 'clamp', find: 'limit between range', about: 'A number that is kept between two others.' },
  { type: 'chance', is: 'value', gives: 'number', text: 'any number from %1 to %2', args: [give('FROM', 'number', num(1)), give('TO', 'number', num(6))], guide: 'random', find: 'random dice luck', about: 'A whole number by chance, both included.' },
  { type: 'is_number', is: 'value', gives: 'yesno', text: '%1 is %2', args: [give('A', 'number', num(2)), one('HOW', [['even', 'even'], ['odd', 'odd'], ['whole', 'a whole number'], ['positive', 'more than 0'], ['negative', 'less than 0']])], guide: 'blocks-and-code', find: 'even odd check positive negative', about: 'Whether a number is like this.' },
  { type: 'share', is: 'value', gives: 'text', text: '%1 out of %2 in percent', args: [give('A', 'number', num(5)), give('B', 'number', num(8))], guide: 'percent', find: '% percentage part', about: 'As it is written: 5 out of 8 is 63%.' },
  { type: 'to_number', is: 'value', gives: 'number', text: '%1 as a number', args: [give('A', 'any', txt('12'))], guide: 'number', find: 'convert parse text', about: 'What a text says as a number, and 0 when it is none.' },
];

