// What the blocks of "Logic" and "Maths" become.
import { t } from '../../../../kit/texts.js';
import { ANY, NUMBER, TEXT, YESNO } from '../types.js';
import { asChosen } from './chosen.js';
import { opposite } from './data.js';
import { either, writeSum } from './sum.js';
import { compared, divided, not, SIGN, testOf } from './test.js';
import { around, ATOM, indent, inside, isOf, joined, OR, UNARY, value } from './tools.js';

const number = (n) => value(String(n), NUMBER, n < 0 ? UNARY : ATOM, { literal: n });
/** A condition that is only looked at once, where the lines before it are sure to run. */
const test = (w, block, input) => w.value(block, input, 'test');
const isPlain = (v) => /^[\p{L}\p{N}_$.-]+$/u.test(v.code);
const escaped = (text) => text.replace(/[$.]/g, '\\$&');
/** Whether the lines in a loop may make this something else: by setting it or adding to it, by what a function does, or while they wait. */
function mayChange(w, v, lines) {
  const text = lines.join('\n');
  const own = [...w.known.functions.keys()].map(escaped);
  const is = escaped(v.code.replace(/\.length$/, ''));
  // (A number under a name of this function is nothing that others could change.)
  const others = is.includes('.') ? `|await |reset\\(${own.length ? `|(?:${own.join('|')})\\(` : ''}` : '';
  return typeof v.literal !== 'number' && new RegExp(`(?<![\\p{L}\\p{N}_$.])(?:${is}(?:\\s*[-+]?=(?!=)|\\.(?:push|splice)\\()${others})`, 'u').test(text);
}
/** What is worked out once, before the loop: 3, data.goal, or kept under a name. lines: what is in the loop. */
const once = (w, name, v, lines = []) => (isPlain(v) && !mayChange(w, v, lines) ? v : w.first(name, v));
const empty = (w, block, lines) => !lines.length && w.problem(block, t('Nothing is inside yet.'), 'hint');
/** head: how it begins, or (lines) => that, when it matters what is in it. */
function loop(w, block, head) {
  const lines = w.inLoop(() => w.body(block, 'DO'));
  empty(w, block, lines);
  return around(typeof head === 'function' ? head(lines) : head, lines);
}

export const LOGIC = {
  if(w, block) {
    const many = Math.min(block.extraState?.elseif || 0, 30) + 1;
    const parts = Array.from({ length: many }, (_, i) => ({ test: i ? w.fixed(() => test(w, block, `IF${i}`)) : test(w, block, 'IF0'), lines: w.body(block, `DO${i}`) }));
    const last = block.extraState?.else ? w.body(block, 'ELSE') : [];
    if (!last.length && parts.every(({ lines }) => !lines.length)) {
      empty(w, block, []);
      // (A question is asked all the same.)
      return parts.some((p) => p.test.code.includes('await ')) ? `${parts[0].test.code};` : null;
    }
    // Only an else: then it is the opposite that matters.
    if (many === 1 && !parts[0].lines.length) return around(`if (${not(parts[0].test).code})`, last, true);
    if (many === 1 && !last.length) return around(`if (${parts[0].test.code})`, parts[0].lines, true);
    const out = [];
    parts.forEach(({ test: is, lines }, i) => {
      out.push(`${i ? '} else ' : ''}if (${is.code}) {`, ...indent(lines));
    });
    if (last.length) out.push('} else {', ...indent(last));
    return [...out, '}'];
  },
  compare(w, block) {
    const [a, b] = ['A', 'B'].map((side) => asChosen(w, w.value(block, side)));
    const sign = w.choice(block, 'OP');
    const isSame = sign === '=' || sign === '!=';
    for (const [one, other] of [[a, b], [b, a]]) {
      // (Yes or no is compared with by asking it, and nothing may be null or undefined.)
      if (isSame && isOf(one, 'yesno') && (other.code === 'true' || other.code === 'false')) return (other.code === 'true') === (sign === '=') ? one : not(one);
    }
    return compared(w, a, SIGN[sign], b);
  },
  and_or(w, block) {
    const sign = w.choice(block, 'OP') === 'or' ? '||' : '&&';
    return joined(test(w, block, 'A'), sign, test(w, block, 'B'), YESNO);
  },
  not: (w, block) => not(w.value(block, 'A', 'test')),
  yes_no: (w, block) => value(w.choice(block, 'YES'), YESNO),
  either: (w, block) => either(testOf(w.value(block, 'IF', 'test')), w.value(block, 'A'), w.value(block, 'B')),
  nothing: () => value('null', { kind: 'nothing' }),

  repeat(w, block) {
    const many = w.value(block, 'N', 'number');
    const i = w.fresh('i');
    return loop(w, block, (lines) => `for (let ${i} = 0; ${i} < ${once(w, 'times', many, lines).code}; ${i}++)`);
  },
  for_each(w, block) {
    const list = w.value(block, 'LIST', 'list');
    const name = String(w.field(block, 'VAR') || 'item');
    // (for (const item of item.tags) would look for the one that isn't there yet.)
    const code = new RegExp(`(?<![\\p{L}\\p{N}_$.])${w.own(name).replace(/\$/g, '\\$&')}(?![\\p{L}\\p{N}_$])`, 'u').test(list.code) ? w.fresh(`${w.own(name)}2`) : w.own(name);
    w.handler?.codes.add(code);
    const lines = w.withNames([[name, code, list.type?.of || ANY]], () => w.inLoop(() => w.body(block, 'DO')));
    empty(w, block, lines);
    let from = isOf(list, 'list', 'text') && !list.maybe ? list.code : `${inside(list, OR)} || []`;
    if (isPlain(list) && mayChange(w, list, lines)) from = `[...${inside(list, ATOM)}]`; // (it changes while it is gone through)
    return around(`for (${w.handler?.plan.loops.has(block.id) ? 'let' : 'const'} ${code} of ${from})`, lines);
  },
  count_up(w, block) {
    const from = once(w, 'from', w.value(block, 'FROM', 'number'));
    let to = w.value(block, 'TO', 'number');
    const name = String(w.field(block, 'VAR') || 'i');
    const code = w.fresh(name);
    const down = from.literal > to.literal;
    const lines = w.withNames([[name, code, NUMBER]], () => w.inLoop(() => w.body(block, 'DO')));
    empty(w, block, lines);
    to = once(w, 'to', to, lines);
    return around(`for (let ${code} = ${from.code}; ${code} ${down ? '>=' : '<='} ${to.code}; ${code}${down ? '--' : '++'})`, lines);
  },
  while(w, block) {
    const is = w.fixed(() => test(w, block, 'TEST'));
    if (!w.inner(block, 'TEST')) return null; // (it would never end, or never begin)
    return loop(w, block, `while (${(w.choice(block, 'HOW') === 'until' ? not(is) : is).code})`);
  },
  leave_loop(w, block) {
    if (!w.handler?.loops) return void w.problem(block, t('This only works inside something that repeats.'));
    return `${w.choice(block, 'HOW')};`;
  },
  wait(w, block) {
    const given = w.value(block, 'N', 'number');
    const n = given.code.includes('await ') ? w.first('seconds', given) : given; // (it can't wait in there)
    const many = typeof n.literal === 'number' ? String(Math.round(Math.max(n.literal, 0) * 1000)) : joined(n, '*', number(1000), NUMBER).code;
    const done = w.small('done');
    return `${w.wait(block, `new Promise((${done}) => setTimeout(${done}, ${many}))`).code};`;
  },
  stop: () => 'return;',
  try(w, block) {
    const error = w.fresh('error');
    const lines = w.body(block, 'DO');
    if (!lines.length) return void empty(w, block, lines);
    w.handler?.errors.push(error);
    const other = w.body(block, 'ELSE');
    w.handler?.errors.pop();
    return ['try {', ...indent(lines), `} catch (${error}) {`, ...indent(other.length ? other : [`console.error(${error});`]), '}'];
  },
  went_wrong(w, block) {
    const error = w.handler?.errors.at(-1);
    if (!error) w.problem(block, t('This only says something in “if it fails”.'));
    return error ? w.call('trouble', [error], TEXT) : value("''", TEXT);
  },
};

const CHECKS = { even: ['%', '===', 0], odd: ['%', '!==', 0], positive: ['', '>', 0], negative: ['', '<', 0] };
export const MATHS = {
  number(w, block) {
    const n = Number(w.field(block, 'NUM'));
    return number(Number.isFinite(n) ? n : 0);
  },
  maths(w, block) {
    const sign = w.choice(block, 'OP');
    const [a, b] = [w.value(block, 'A', 'number'), w.value(block, 'B', 'number')];
    return sign === '/' || sign === '%' ? divided(w, a, sign, b) : joined(a, sign, b, NUMBER);
  },
  sum: (w, block) => writeSum(w, block, w.field(block, 'SUM')),
  round: (w, block) => w.call(w.choice(block, 'HOW'), [w.value(block, 'A', 'number').code], NUMBER),
  round_to: (w, block) => w.call('round', [w.value(block, 'A', 'number').code, w.value(block, 'DIGITS', 'number').code], NUMBER),
  of_number(w, block) {
    const a = w.value(block, 'A', 'number');
    const how = w.choice(block, 'HOW');
    return how === 'minus' ? opposite(a) : how === 'sqrt' ? value(`Math.sqrt(${a.code})`, NUMBER) : w.call('abs', [a.code], NUMBER);
  },
  min_max: (w, block) => w.call(w.choice(block, 'HOW'), [w.value(block, 'A', 'number').code, w.value(block, 'B', 'number').code], NUMBER),
  clamp: (w, block) => w.call('clamp', ['A', 'LOW', 'HIGH'].map((input) => w.value(block, input, 'number').code), NUMBER),
  chance: (w, block) => w.call('random', [w.value(block, 'FROM', 'number').code, w.value(block, 'TO', 'number').code], NUMBER),
  is_number(w, block) {
    const a = w.value(block, 'A', 'number');
    const how = CHECKS[w.choice(block, 'HOW')];
    if (!how) return value(`Number.isInteger(${a.code})`, YESNO);
    const [rest, sign, n] = how;
    return joined(rest ? joined(a, rest, number(2), NUMBER) : a, sign, number(n), YESNO);
  },
  share(w, block) {
    const [a, b] = [w.value(block, 'A', 'number'), w.value(block, 'B', 'number')];
    return w.call('percent', [divided(w, a, '/', b).code], TEXT); // (out of nothing: none of it)
  },
  to_number: (w, block) => w.call('number', [w.value(block, 'A').code], NUMBER),
};
