// What the blocks of a file are written with (write/*.js say what each block becomes): w.value(block, 'A') is the code of what stands in a room of it, w.body(block, 'DO') the
// lines of what is inside, and w keeps what is imported, which names there are, and what isn't right.
//
// One writer writes a whole file once. Whether a function has to wait for something, or a name is taken, is only known at the end: generate.js then writes it again with `known`.
import { t } from '../../../../kit/texts.js';
import { compile, holes, namesIn } from '../../made/expr.js';
import { NAME, nameFrom, isName } from '../../model/project.js';
import { quote } from '../../model/print.js';
import { argsOf, blockOf } from '../catalogue.js';
import { TAKEN } from '../kitNames.js';
import { ANY, fieldOfType, NOTE, NUMBER, TEXT, typeOfData, YESNO } from '../types.js';
import { ATOM, AWAIT, bare, indent, isOf, marked, memberOf, object, textValue, UNARY, value } from './tools.js';
import { isOff, planNames } from './names.js';
import { testOf } from './test.js';
import { writeSum } from './sum.js';

const HERE = new Set(['note', 'given', 'screen']);
const EMPTY = { number: () => value('0', NUMBER, ATOM, { literal: 0 }), text: () => textValue('', TEXT), words: () => textValue('', TEXT), yesno: () => value('false', YESNO), list: () => value('[]', { kind: 'list', of: ANY }) };
const emptyOf = (is) => (EMPTY[is] || (() => value('null', { kind: 'nothing' })))();

export function makeWriter({ project, name: file, write, known }) {
  const kit = new Set();
  const shared = new Set();
  const problems = new Map(); // (each thing that is wrong with a block only once)
  const types = new Map(); // block -> what it is, for the editor
  const reach = new Map(); // block -> the names there are for what is in it
  const mine = new Set(); // names of the person's own in this file
  const waits = new Set(); // the functions of this file that wait for something
  const scopes = []; // [Map of name -> { code, type, used }], the nearest one last
  let handler = null; // the function that is being written: { waits, sync: whether it can't, loops, errors, codes: names it has, plan, before }
  let notes = []; // comments on values, for over the line

  const w = {
    project, file, types, problems: () => [...problems.values()], isShared: file === 'shared',
    problem(block, text, level = 'error') {
      const key = `${block.id} ${text}`;
      if (!problems.has(key)) problems.set(key, { block: block.id, text, level });
    },

    // ---- Names
    /** Something of the kit, by the name that it has in this file. */
    kit(name) {
      kit.add(name);
      return known.alias.has(name) ? `${name}_` : name;
    },
    call: (name, args, type, order) => value(`${w.kit(name)}(${args.join(', ')})`, type, order),
    /** A name of the person's own that code can have. */
    own(name, otherwise) {
      const code = ownName(name, otherwise);
      mine.add(code);
      return code;
    },
    /** One of the person's own functions, by its name: what is shared is imported. */
    calls(name) {
      if (known.functions.get(name)?.shared) shared.add(name);
      return name;
    },
    /** What a name stands for here, or undefined. */
    look(name) {
      const found = scopes.findLast((scope) => scope.has(name))?.get(name);
      if (found) found.used = true;
      return found;
    },
    /** The thing that was pressed or whose turn it is, without counting as used. */
    item: () => scopes.findLast((scope) => scope.has('item'))?.get('item'),
    // (whole: with its text. What a list gives has only the beginning of it.)
    noteBeside: () => value(`${w.kit('note')}()`, NOTE, ATOM, { maybe: true, steady: true, whole: true }),
    givenHere: () => value(`${w.kit('given')}()`, known.given, ATOM, { maybe: true, steady: true }),
    /** Every name there is here: [{ name, type }] */
    names: () => [...new Map(scopes.flatMap((scope) => [...scope]))].filter(([name]) => name !== '_' && name !== 'index').map(([name, { type }]) => ({ name, type: type || ANY })),
    give: (name, is) => scopes.at(-1).set(name, { used: false, ...is }),
    /** Run fn with these names besides: [[name, its code, type]]. */
    withNames(names, fn) {
      scopes.push(new Map(names.map(([name, code, type]) => [name, { code, type, used: false }])));
      const result = fn();
      scopes.pop();
      return result;
    },

    /** A name that nothing in this function has yet, for what the code keeps in between or the person named. */
    fresh(name) {
      const good = w.own(name);
      let code = good;
      for (let n = 2; handler?.codes.has(code) || known.functions.has(code); n++) code = `${good}${n}`;
      handler?.codes.add(code);
      mine.add(code);
      return code;
    },
    /** A name for a small function's own thing: it only has to be another one than those it can see. */
    small(name) {
      const seen = new Set(scopes.flatMap((scope) => [...scope.values()].map((is) => is.code)));
      let code = name;
      for (let n = 2; seen.has(code); n++) code = `${name}${n}`;
      mine.add(code);
      return code;
    },
    /** Keep a value under a name in the lines before this one. Where that can't be done it stays where it is. */
    first(name, v) {
      if (!handler || handler.sync || handler.fixed) return v;
      const code = w.fresh(name);
      handler.before.push(`const ${code} = ${v.code};`);
      return { ...v, code, order: ATOM, words: undefined };
    },
    /** What is worked out again and again, or perhaps never: nothing of it goes in the lines before. */
    fixed(fn) {
      if (handler) handler.fixed++;
      const result = fn();
      if (handler) handler.fixed--;
      return result;
    },

    // ---- Waiting
    /** await …. Inside something that can't wait, such as the condition of a filter, it is a problem. */
    wait(block, code, type = ANY, is = 'any') {
      if (handler?.sync) {
        w.problem(block, t("This has to wait for something, and that can't be done in here. Keep it under a name first, above."));
        return emptyOf(is);
      }
      if (handler) handler.waits = true;
      return value(`await ${code}`, type, AWAIT);
    },
    /** What is written in here can't wait. */
    atOnce(fn) {
      if (!handler) return fn();
      const was = handler.sync;
      handler.sync = true;
      const result = fn();
      handler.sync = was;
      return result;
    },
    /** A function with these blocks in it. names: [[name, type]] of what it is called with. Gives { lines, waits, params: those that are used }. */
    fn(first, names = [], isFunction = false) {
      const was = handler;
      const plan = was?.plan || planNames(first, names.map(([name]) => name));
      handler = { waits: false, sync: false, fixed: 0, loops: 0, errors: [], before: [], gives: false, isFunction: was ? was.isFunction : isFunction, plan, codes: new Set([...(was?.codes || []), ...names.map(([name]) => name)]) };
      const scope = new Map(names.map(([name, type]) => [name, { type, code: name, used: false }]));
      scopes.push(scope);
      const top = was ? [] : plan.top.map((name) => {
        const code = w.fresh(name);
        scope.set(name, { code, used: false });
        return code;
      });
      const lines = [...(top.length ? [`let ${top.join(', ')};`] : []), ...w.stack(first)];
      scopes.pop();
      const { waits: does, gives } = handler;
      handler = was;
      const params = names.map(([name]) => name);
      return { lines, waits: does, gives, params: params.slice(0, params.findLastIndex((name) => scope.get(name).used) + 1) };
    },
    /** The same as a value: () => { … }, or () => one thing. */
    arrow(first) {
      const { lines, waits: does } = w.fn(first);
      const [one] = lines;
      if (lines.length === 1 && !does && !/^(?:const|let|if|for|while|try|return|throw|\/\/)\b|^\/\/|\n/.test(one)) {
        const code = bare(one).replace(/;$/, '');
        return `() => ${/^[\w$.[\]]+ [-+]?= /.test(code) ? `(${code})` : code}`;
      }
      return `${does ? 'async ' : ''}() => {\n${indent(lines).join('\n')}\n}`;
    },
    inLoop(fn) {
      if (handler) handler.loops++;
      const result = fn();
      if (handler) handler.loops--;
      return result;
    },
    get handler() {
      return handler;
    },

    // ---- Blocks
    inner: (block, input) => block.inputs?.[input]?.block || block.inputs?.[input]?.shadow,
    /** The code of what is in a room. as: 'number', 'text', 'test' (yes or no) or 'list' where it has to be that. */
    value(block, input, as) {
      const inner = w.inner(block, input);
      const arg = argsOf(blockOf(block.type) || {}).find((a) => a.input === input) || {};
      reach.set(`${block.id} ${input}`, w.names());
      if (!inner || isOff(inner)) {
        if (!arg.optional && !(as === 'loose')) w.problem(block, t('Something is missing in the gap.'), 'warning');
        return emptyOf(as === 'test' ? 'yesno' : ['number', 'text', 'list'].includes(as) ? as : arg.is);
      }
      const it = w.valueOf(inner);
      return as === 'number' ? w.asNumber(it) : as === 'test' ? testOf(it) : it;
    },
    valueOf(block) {
      const comment = block.icons?.comment?.text;
      if (comment) notes.push(comment);
      reach.set(block.id, w.names());
      const how = write[block.type];
      const is = blockOf(block.type)?.is;
      const it = how && is === 'value' ? how(w, block) : null;
      if (!it) w.problem(block, unknown());
      types.set(block.id, it?.type || ANY);
      return it || value('null');
    },
    asNumber(v) {
      if (v.literal !== undefined && typeof v.literal === 'string' && /^\s*-?\d+(?:\.\d+)?\s*$/.test(v.literal)) return value(String(+v.literal), NUMBER, v.literal.trim()[0] === '-' ? UNARY : ATOM, { literal: +v.literal });
      if (v.literal === '') return value('0', NUMBER, ATOM, { literal: 0 });
      return isOf(v, 'text', 'day', 'thing', 'note') || v.maybe || (v.type?.kind === 'any' && !v.raw) ? w.call('number', [v.code], NUMBER) : v;
    },
    /** The lines of a stack of blocks. */
    body: (block, input) => w.stack(w.inner(block, input)),
    stack(first) {
      const lines = [];
      scopes.push(new Map());
      for (let block = first; block; block = block.next?.block) {
        if (isOff(block)) continue;
        const { lines: some, ends } = w.statement(block);
        lines.push(...some);
        const next = block.next?.block;
        if (ends && next) {
          w.problem(next, t('This never runs: the block above it ends it all.'), 'warning');
          break;
        }
      }
      scopes.pop();
      return lines;
    },
    statement(block) {
      const was = [notes, handler?.before];
      notes = [];
      if (handler) handler.before = [];
      reach.set(block.id, w.names());
      const how = write[block.type];
      const isKnown = how && blockOf(block.type)?.is === 'do';
      const made = isKnown ? how(w, block) : null;
      if (!isKnown) w.problem(block, unknown());
      const comment = block.icons?.comment?.text;
      const lines = [...(handler?.before || []), ...(Array.isArray(made) ? made : made ? [made] : []).filter((line) => line != null)];
      const all = [...[comment, ...notes].filter(Boolean).flatMap(commentLines), ...lines.map((line) => marked(line, block.id))];
      notes = was[0];
      if (handler) [, handler.before] = was;
      return { lines: all, ends: lines.length > 0 && ENDS.has(block.type) };
    },

    // ---- What the fields say
    field: (block, field) => block.fields?.[field] ?? argsOf(blockOf(block.type) || {}).find((a) => a.field === field)?.start ?? '',
    /** The one of its choices that a field has: never anything else. */
    choice(block, field) {
      const { options = [['']] } = argsOf(blockOf(block.type)).find((a) => a.field === field) || {};
      const is = String(block.fields?.[field] ?? options[0][0]);
      return options.some(([one]) => one === is) ? is : options[0][0];
    },
    /** data.glasses, as a value. */
    data(block, field = 'DATA') {
      const name = w.field(block, field);
      const there = project.data[name];
      if (!there) w.problem(block, name ? t('There is no data called “{name}” any more.', { name }) : t('Choose what data this is about.'));
      return value(name ? memberOf(value(w.kit('data')), name) : 'null', typeOfData(there), ATOM, { data: name });
    },
    dataName(block, field = 'DATA') {
      w.data(block, field);
      return quote(w.field(block, field));
    },
    part(block, field = 'PART') {
      const name = w.field(block, field);
      if (!known.parts.has(name)) w.problem(block, name ? t('There is no part called “{name}” any more.', { name }) : t('Choose a part. First put one on the screen, in Layout.'));
      return quote(name);
    },
    partCall: (block, rest, type) => value(`${w.kit('part')}(${w.part(block)})${rest}`, type),
    screen(block, field = 'SCREEN') {
      const name = w.field(block, field);
      if (!project.screens[name]) w.problem(block, name ? t('There is no screen called “{name}” any more.', { name }) : t('Choose a screen.'));
      return quote(name);
    },
    /** A field of a thing: { code, type }. */
    member(block, of, field = 'FIELD') {
      const name = String(w.field(block, field));
      const type = fieldOfType(of.type, name);
      if (!name) w.problem(block, t('Choose a field.'));
      else if (!type) w.problem(block, of.type.fields ? t('“{name}” is not one of its fields.', { name }) : t('This has no fields: only the things in a list of things have.'));
      return value(memberOf(of, name || 'title'), type || ANY, ATOM, { maybe: of.maybe });
    },
    /** Words that are translated, with what stands in {…}: a value with words: { text, values: [names that code has to hand over] }. */
    words(block, field = 'TEXT') {
      const text = String(w.field(block, field) ?? '');
      const values = new Set();
      for (const hole of holes(text)) {
        const { missing, needs, wrong } = w.holeOf(hole);
        needs.forEach((name) => values.add(name));
        if (wrong) w.problem(block, t("“{sum}” can't be read.", { sum: `{${hole}}` }));
        for (const name of missing) w.problem(block, t('There is no “{name}” here.', { name }));
      }
      if (!holes(text).length && !/\p{L}/u.test(text)) return textValue(text, TEXT);
      const given = [...values].map((name) => [name, w.look(name).code]);
      // (Its code is only made when somebody asks for it: toast('Hello') needs no t().)
      return {
        get code() {
          return `${w.kit('t')}(${[quote(text), ...(given.length ? [object(given)] : [])].join(', ')})`;
        },
        ...{ type: TEXT, order: ATOM, words: { text, given }, ...(!holes(text).length && { plain: text }) },
      };
    },
    /** What a {…} asks for: needs are the names of this place that code has to hand over, missing those that are nowhere. */
    holeOf(hole) {
      if (compile(hole).error) return { needs: [], missing: [], wrong: true };
      const [needs, missing] = [[], []];
      const item = w.item();
      for (const name of namesIn(hole)) {
        if (w.look(name)) needs.push(name);
        // (As the texts do it when they are filled in: a field of the thing goes before data of the same name.)
        else if (item && fieldOfType(item.type, name) && (item.type.fields || !project.data[name])) {
          if (w.look('item')) needs.push('item');
        } else if (!project.data[name] && !HERE.has(name)) missing.push(name);
      }
      return { needs, missing };
    },
    /** For what translates by itself, such as toast(): { text: its code, given: what goes with it }. */
    said: (v) => (v.words ? { text: quote(v.words.text), given: v.words.given } : { text: v.code, given: [] }),
    sum: (block, text) => writeSum(w, block, text),

    /** Write something that is left out: only what it says of the types and names is kept. */
    quietly(fn) {
      const was = [new Map(problems), new Set(kit), new Set(shared), new Set(mine)];
      fn();
      for (const [now, before] of [[problems, was[0]], [kit, was[1]], [shared, was[2]], [mine, was[3]]]) {
        now.clear();
        for (const one of before) {
          if (now instanceof Map) now.set(...one);
          else now.add(one);
        }
      }
    },
    written: new Set(), made: [], // the functions of this file
    known, kitUsed: kit, sharedUsed: shared, mine, waits, reach,
  };
  return w;
}

/** A name that people gave, as one that code can have. */
export function ownName(name, otherwise = 'thing') {
  const text = String(name ?? '').trim();
  const good = text === 'item' || text === 'index' || isName(text) ? text : NAME.test(text) && text !== '_' ? `${text}_` : nameFrom(text, otherwise);
  return TAKEN.has(good) ? `${good}_` : good;
}
export const unknown = () => t('This block is not known here. It may come from a newer version.');
const ENDS = new Set(['stop', 'give_back', 'leave_loop']);
/** A comment as lines of code: nothing in it can get out of it. */
export const commentLines = (text) => String(text).split(/[\n\r\u2028\u2029]+/).filter((line) => line.trim()).map((line) => `// ${line.trim()}`.replaceAll('\0', ''));
