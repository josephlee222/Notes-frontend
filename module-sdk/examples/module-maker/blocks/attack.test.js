// @vitest-environment jsdom
// Blocks put together by chance, with odd names and texts in them: what they become has to be code that can be read, and that uses only names which are there.
import { expect, it } from 'vitest';
import { BLOCKS } from './catalogue.js';
import { codeFrom } from './generate.js';
import { project, run, savedAs, unknownNames } from './testing.js';

const P = project();
const ODD = ['', ' ', 'item', 'index', '_', 'data', 'when', 't', 'note', 'class', 'await', 'constructor', '__proto__', "it's \"so\" \\", '\n\r\u2028\u2029', '</script>', '${1}`', '*/ } //', '{glasses} {nope} {item.title}', '{{', '{constructor}', '😀', '\ud83d', 'm²', 'مرحبا', 'x'.repeat(300), '-1', '1e999', '007', 0, -3.5, null, true, 'glasses', 'answer', 'found', 'toast'];
const PICK = { part: ['add', 'title', 'list', 'remove', 'shopping', 'cross', 'read', 'about'], screen: ['main', 'book'], data: Object.keys(P.data), field: ['title', 'done', 'pages', 'id'], name: ['item', 'answer', 'result', 'note', 'i'], function: ['double', 'myBlock'], prop: ['text', 'label', 'icon'], look: ['filled', 'text'] };
const WRITE = { number: [1, -2, 0, 2.5], text: ['Hello', 'a', ''], words: ['Hello', '{glasses} left', '{item.title}'], sum: ['glasses + 1', 'count(books)', 'item.title', '1 +', 'a b'], name: ['item', 'answer', 'result', 'double', 'x'], code: ['data.goal', '1 + 1'], day: ['2026-12-30', ''] };

function dice(seed) {
  let s = seed;
  const next = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  return { next, of: (list) => list[Math.floor(next() * list.length)], up: (n) => Math.floor(next() * n) };
}
const of = (is) => BLOCKS.filter((one) => one.is === is);
/** One of them with everything in it. odd: how often there is something in it that nobody would put there. */
function makeBlocks(seed, odd) {
  const d = dice(seed);
  let id = 0;
  const values = of('value');
  const block = (known, deep) => {
    const one = { type: known.type, id: `b${++id}`, fields: {}, inputs: {} };
    const args = [...(known.args || []), ...(known.more || []).flatMap(([, all]) => all)];
    if (known.grows) {
      one.extraState = { items: d.up(4), inputs: d.up(3), elseif: d.up(2), else: d.next() < 0.5, fields: ['title', 'done', 'pages'].slice(d.up(3)) };
      for (let i = 0; i < 3; i++) Object.assign(one.fields, { [`IN${i}`]: d.of([...WRITE.name, ...ODD]) });
      for (const room of ['ITEM0', 'ITEM1', 'ITEM2', 'ARG0', 'ARG1', 'IF1', 'FIELD_title', 'FIELD_pages']) args.push({ input: room });
      for (const room of ['DO1', 'ELSE']) args.push({ body: room });
    }
    for (const arg of args) {
      if (arg.input) {
        if (deep < 4 && d.next() < 0.85) one.inputs[arg.input] = { block: value(arg.is, deep + 1) };
      } else if (arg.body) {
        if (deep < 4) one.inputs[arg.body] = { block: stack(d.up(3), deep + 1) };
      } else {
        const some = arg.pick ? PICK[arg.pick] : arg.options ? arg.options.map(([v]) => v) : WRITE[arg.write];
        // (A block of code is code: what is in there is the person's.)
        one.fields[arg.field] = d.next() < odd && arg.write !== 'code' ? d.of(ODD) : d.of(some);
      }
    }
    if (d.next() < 0.1) one.icons = { comment: { text: d.of(['why', '*/ x', 'a\nb\u2028c']) } };
    return one;
  };
  const value = (is, deep) => block(d.of(d.next() < 0.7 ? values.filter((v) => v.gives === is || is === 'any' || v.gives === 'any') : values), deep);
  function stack(n, deep) {
    const some = Array.from({ length: n }, () => block(d.of(of('do')), deep));
    return some.reduceRight((after, one) => ({ ...one, ...(after && { next: { block: after } }) }), undefined);
  }
  const tops = Array.from({ length: 1 + d.up(3) }, () => ({ ...block(d.of(of('when')), 0), next: { block: stack(1 + d.up(4), 0) } }));
  return savedAs(...tops);
}

it('whatever is in them, the code can be read', async () => {
  for (let seed = 1; seed <= 300; seed++) {
    const saved = makeBlocks(seed, seed % 2 ? 0.25 : 0);
    for (const name of ['main', 'shared']) {
      const { code } = codeFrom(JSON.parse(JSON.stringify(saved)), { project: P, name });
      try {
        expect(unknownNames(code).filter((one) => one !== 'undefined')).toEqual([]);
        await run(code);
      } catch (e) {
        e.message = `seed ${seed} ${name}: ${e.message}\n${code}`;
        throw e;
      }
    }
  }
});
