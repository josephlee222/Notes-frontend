// Blocks for what is done: the lines of the tree of the code (tree.js) as blocks, one after the other. Lines that no block can say stay together in a block “code”. Each block
// has with it where it is from, as `at`: [from, to] in the code.
import { isName } from '../../model/names.js';
import { made } from '../arrange.js';
import { each, isCall, isData, isId, methodOf, minus, not, plus, sameTree, some, uses } from './nodes.js';
import { startOf } from './lines.js';
import { blocksLike } from './patterns.js';
import { filled } from './values.js';

/** What is made in these lines for the ones after them. */
function madeIn(lines) {
  const all = new Set();
  for (const line of lines) {
    if (line.k === 'let') all.add(line.one);
    // (A function or a class in here has its name as the first thing.)
    else if (line.type === 'FunctionDeclaration' || line.type === 'ClassDeclaration') all.add(line.of[0].one);
    else if (line.type === 'VariableDeclaration') each(line, (e) => (e.first && all.add(e.one), e.k !== 'fn'));
  }
  return all;
}
const typeIn = (lines, one) => lines.find((line) => line.k === 'let' && line.one === one)?.v?.t;
const sets = (line, all) => some(line, (e) => e.k === 'set' && all.has(e.to.one));

/** Adds stack(lines) to what blocks are made with (values.js says what that has): the blocks for these lines, each under the one before. */
export function statementsFor(m) {
  m.stack = (lines) => m.inside([], () => {
    const blocks = [];
    for (let i = 0; i < lines.length; ) {
      const found = m.first(() => (m.isCode(lines[i]) ? null : several(lines, i) || one(lines, i)));
      if (!found && lines[i].many && lines[i].many === lines[i - 1]?.many) {
        // (Some of what was one in the code is there already.)
        m.keepAsCode(lines[i]);
        return m.stack(lines);
      }
      const many = found ? found.many : piece(lines, i);
      const at = [lines[i].at?.[0], lines[i + many - 1].at?.[1]];
      const last = blocks.at(-1);
      if (found) blocks.push(...found.before, ...found.blocks.map((block) => ({ ...block, at })));
      // (Lines of code that follow each other are one block.)
      else if (last?.type === 'code') blocks[blocks.length - 1] = code([last.at[0], at[1]]);
      else blocks.push(code(at));
      for (const is of madeIn(lines.slice(i, i + many))) m.know(is.name, is, typeIn(lines, is));
      i += many;
    }
    return blocks;
  });
  const code = (at) => ({ ...made('code', { CODE: m.codeAt(at) }), at });
  /** How many lines go together when this one stays code: all that were one in the code, and those that change what is made in it. */
  function piece(lines, i) {
    let end = i + 1;
    for (let to = end; to <= lines.length; to++) {
      const before = lines[to - 1];
      if ((before.many && before.many === lines[i].many) || (to > end && sets(before, madeIn(lines.slice(i, end))))) end = to;
    }
    while (lines[end] && lines[end].many && lines[end].many === lines[end - 1].many) end++;
    return end - i;
  }

  // ---- Blocks for more than one line
  /** const answer = await ask(…); if (answer) { … } */
  function several(lines, i) {
    const [line, next] = lines.slice(i);
    const question = line.k === 'let' && line.v?.k === 'await' ? line.v.a : line.k === 'do' && line.e.k === 'await' ? line.e.a : null;
    if (!isCall(question, 'ask', 'choose')) return null;
    const isAsked = line.k === 'let' && next?.k === 'if' && !next.last.length && next.parts.length === 1 && isThere(next.parts[0].test, line.one) && !uses(lines.slice(i + 2), line.one);
    if (!isAsked && (line.k === 'let' || m.isCode(question))) return null;
    if (m.isCode(line.v || line.e) || (isAsked && m.isCode(next))) return null;
    const [title, more] = question.args;
    const isText = isCall(question, 'ask');
    const start = isText && more?.entries?.length === 1 && more.entries[0][0] === 'value' ? more.entries[0][1] : null;
    if ((isText ? more && !start : !more) || (isAsked && !isName(line.name))) return null;
    const all = { TITLE: m.value(title, 'words'), ...(!isText ? { LIST: m.value(more, 'list') } : start && { START: m.value(start, 'text') }), ...(isAsked && { VAR: line.name }) };
    const inner = isAsked ? m.inside([[line.name, line.one, line.v.t]], () => m.stack(next.parts[0].body)) : [];
    const block = filled(isText ? 'ask_text' : 'choose', { ...all, ...(inner.length && { DO: inner }) });
    return block && { many: isAsked ? 2 : 1, blocks: [block] };
  }
  const isThere = (test, one) => test.k === 'not' && isCall(test.a, 'empty') && isId(test.a.args[0], one);

  /** One line, or as many as a block has that is known by what its writer writes. */
  function one(lines, i) {
    const hand = () => {
      const block = m.tried(() => byHand(lines[i]));
      return block && { many: 1, blocks: [block] };
    };
    const isDone = lines[i].k === 'do';
    const made = isDone && hand();
    if (made) return made;
    for (const found of blocksLike(lines.slice(i))) {
      const block = m.tried(() => m.fill(found));
      if (block) return { many: found.many, blocks: [block] };
    }
    return isDone ? null : hand();
  }

  // ---- One line
  const body = (input, lines, names = []) => {
    const blocks = m.inside(names, () => m.stack(lines));
    return blocks.length ? { [input]: blocks } : {};
  };
  function byHand(line) {
    switch (line.k) {
      case 'let':
        return line.v ? keep(line.name, line.v) : null;
      case 'set':
        if (!line.to.one) return null;
        return m.look(line.to.name) === line.to.one ? keep(line.to.name, line.op === '=' ? line.v : changed(line)) : null;
      case 'do':
        return done(line.e.k === 'await' && line.e.a.fn?.own ? line.e.a : line.e);
      case 'cut':
        return isData(line.list) ? filled('remove_at', { DATA: line.list.key.v, N: m.value(plus(line.n, 1), 'number') }) : null;
      case 'if': {
        const tests = line.parts.map((p, n) => (n ? m.alone(() => m.value(p.test, 'yesno')) : m.value(p.test, 'yesno')));
        const all = Object.assign({}, ...line.parts.map((p, n) => ({ [`IF${n}`]: tests[n], ...body(`DO${n}`, p.body) })), body('ELSE', line.last));
        const grown = { ...(line.parts.length > 1 && { elseif: line.parts.length - 1 }), ...(line.last.length && { else: true }) };
        return filled('if', all, Object.keys(grown).length ? { extraState: grown } : {});
      }
      case 'each':
        return filled('for_each', { VAR: line.name, LIST: m.value(line.list, 'list'), ...body('DO', line.body, [[line.name, line.one, line.list.t?.of]]) });
      case 'times':
        return filled('repeat', { N: m.value(line.n, 'number'), ...body('DO', line.body) });
      case 'count':
        return isName(line.name) ? filled('count_up', { VAR: line.name, FROM: m.value(line.from, 'number'), TO: m.value(line.to, 'number'), ...body('DO', line.body, [[line.name, line.one, { kind: 'number' }]]) }) : null;
      case 'while': {
        const isUntil = line.test.k === 'not';
        return filled('while', { HOW: isUntil ? 'until' : 'while', TEST: m.alone(() => m.value(isUntil ? not(line.test) : line.test, 'yesno')), ...body('DO', line.body) });
      }
      case 'leave':
        return made('leave_loop', { HOW: line.how });
      case 'return':
        return line.v ? filled('give_back', { VALUE: m.value(line.v) }) : made('stop');
      case 'try': {
        m.errors.push(line.one);
        // (That it is written down comes by itself where nothing else is done.)
        const [first, ...rest] = line.other;
        const other = first && !rest.length && first.k === 'do' && methodOf(first.e) === 'error' ? [] : line.other;
        const block = filled('try', { ...body('DO', line.body), ...body('ELSE', other, line.one ? [[line.name, line.one]] : []) });
        m.errors.pop();
        return block;
      }
      default:
        return null;
    }
  }
  const keep = (name, v) => (isName(name) ? filled('remember', { VAR: name, VALUE: m.value(v) }) : null);
  /** x += 2, as what x is after it. */
  const changed = ({ to, v }) => ({ k: 'bin', ...(v.k === 'neg' || v.v < 0 ? { op: '-', b: minus(v) } : { op: '+', b: v }), a: { ...to, at: undefined }, t: { kind: 'number' } });

  function done(e) {
    if (e.fn?.own) return filled('run', { NAME: e.fn.name, ...m.given(e) }, { extraState: { inputs: m.inputsOf(e) } });
    const [a, b] = e.args || [];
    if (isCall(e, 'toast') && b?.entries?.length === 1 && b.entries[0][0] === 'undo' && b.entries[0][1].k === 'fn') return filled('say_undo', { TEXT: m.value(a, 'words'), ...body('DO', b.entries[0][1].body) });
    return methodOf(e) === 'push' && a.k === 'obj' && isData(e.fn.from) ? add(e.fn.from.key.v, a) : null;
  }
  /** A new thing in a list of things: only the fields that aren't as they always start. */
  function add(DATA, thing) {
    const data = m.world.project.data[DATA];
    if (data?.kind !== 'records') return null;
    const kindOf = (name) => data.fields[name]?.kind ?? data.fields[name];
    if (thing.entries.some(([name]) => !data.fields?.[name])) return null;
    const given = thing.entries.filter(([name, v]) => !sameTree(v, startOf(kindOf(name)))).sort(([a], [b]) => Object.keys(data.fields).indexOf(a) - Object.keys(data.fields).indexOf(b));
    return filled('add_thing', { DATA, ...Object.fromEntries(given.map(([name, v]) => [`FIELD_${name}`, m.value(v, { number: 'number', date: 'day' }[kindOf(name)])])) }, { extraState: { fields: given.map(([name]) => name) } });
  }
}
