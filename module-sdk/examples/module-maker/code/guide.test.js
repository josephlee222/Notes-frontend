import { describe, expect, it } from 'vitest';
import * as guide from '../guide/data/index.js';
import { wholeOf } from '../guide/example.js';
import { checkCode } from './check.js';
import { completionsAt } from './complete.js';
import { sample } from './sample.js';

const project = sample();
const OWN = /^(?:Component|Variable|Screen) “.*” not found|can't be pressed/; // (each example has parts and data of its own, which this project doesn't have)

describe('with the guide as it is', () => {
  it('the checks say nothing about its examples', () => {
    const isJs = ({ code, kind }) => code && !kind;
    const all = guide.ENTRIES.flatMap(({ id, example, given, tries, body = [] }) => [...(example ? [{ id, code: example, given, isPiece: !!tries }] : []), ...body.filter(isJs).map(({ code, given: names }) => ({ id: `${id} (body)`, code, given: names }))]);
    const said = all.flatMap(({ id, code, given = [], isPiece }) =>
      checkCode(wholeOf(code), { project, name: 'main', guide })
        .filter(({ message }) => !OWN.test(message) && !given.some((name) => message.includes(`“${name}”`)))
        .filter(({ message }) => !isPiece || !/not loaded yet/.test(message)) // (one value, for inside something)
        .map(({ message }) => `${id}: ${message}`),
    );
    expect(said).toEqual([]);
  });
  it('everything in it is found while typing', () => {
    const missing = guide.ENTRIES.filter(({ kind, id, only }) => ['method', 'command', 'value'].includes(kind) && /^[\w$]+(\.[\w$]+)?$/.test(id) && !only).filter(({ id }) => {
      // (Of a part that isn't there nobody knows what it can do, so all is offered.)
      const code = id.replace(/^part\./, "part('gone').");
      const found = completionsAt({ code, pos: code.length, where: 'js', explicit: true, project, name: 'main', guide });
      return !found?.options.some(({ label }) => label === id.split('.').at(-1));
    });
    expect(missing.map(({ id }) => id)).toEqual([]);
  });
});
