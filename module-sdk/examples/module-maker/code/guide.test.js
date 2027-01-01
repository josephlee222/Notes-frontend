import { describe, expect, it } from 'vitest';
import * as guide from '../guide/data/index.js';
import { wholeOf } from '../guide/example.js';
import { checkCode } from './check.js';
import { completionsAt } from './complete.js';
import { sample } from './sample.js';

const project = sample();
const OWN = /^There is no (part|data|screen) called|can't be pressed|isn't there yet/; // (each example has parts and data of its own, which this project doesn't have, and some are a line for inside something)

describe('with the guide as it is', () => {
  it('the checks say nothing about its examples', () => {
    const said = guide.ENTRIES.filter(({ example }) => example).flatMap(({ id, example, given = [] }) =>
      checkCode(wholeOf(example), { project, name: 'main', guide })
        .filter(({ message }) => !OWN.test(message) && !given.some((name) => message.includes(`“${name}”`)))
        .map(({ message }) => `${id}: ${message}`),
    );
    expect(said).toEqual([]);
  });
  it('everything in it is found while typing', () => {
    const missing = guide.ENTRIES.filter(({ kind, id, only }) => ['method', 'command', 'value'].includes(kind) && /^[\w$]+(\.[\w$]+)?$/.test(id) && !only).filter(({ id }) => {
      const code = id.replace(/^part\./, "part('title').");
      const found = completionsAt({ code, pos: code.length, where: 'js', explicit: true, project, name: 'main', guide });
      return !found?.options.some(({ label }) => label === id.split('.').at(-1));
    });
    expect(missing.map(({ id }) => id)).toEqual([]);
  });
});
