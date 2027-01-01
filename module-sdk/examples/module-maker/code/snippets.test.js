import { describe, expect, it } from 'vitest';
import { newProject } from '../model/project.js';
import { addImport } from './imports.js';
import { checkCode } from './check.js';
import { exampleFor, piecesFor } from './snippets.js';
import { sample } from './sample.js';
import { applyChanges } from './text.js';

/** As it is once it was put in, each gap with what stands in it at first. */
const filled = (code) => code.replace(/\$\{(?:\d+:?)?([^{}]*)\}/g, '$1');

describe('the pieces of code', () => {
  it('can be read, and name what is there', () => {
    for (const project of [sample(), newProject({ name: 'Empty' })]) {
      for (const { items } of piecesFor(project, 'main')) {
        for (const { code, uses, choose } of items) {
          for (const one of [code, ...(choose || []).map((c) => c.code)]) {
            // (A gap with nothing in it stands for a value.)
            let text = one.replace(/(= |\(|: |push\()\$\{\}(?=[,;)} ])/g, '$1null').replace('function ${name}(null)', 'function ${name}()');
            text = `async () => {\n${filled(text)}\n};`;
            for (const name of uses) text = applyChanges(text, [addImport(text, name)]);
            const wrong = checkCode(text, { project, name: 'main' }).filter((w) => project.screens.book || !/There is no/.test(w.message));
            expect({ one, wrong }).toEqual({ one, wrong: [] });
          }
        }
      }
    }
  });
  it('have examples for each kind of file', () => {
    expect(exampleFor(sample(), 'main')).toContain("when.pressed('add', () => {\n  data.glasses += 1;");
    expect(exampleFor(newProject({ name: 'Empty' }), 'main')).toContain("when.pressed('add'");
    expect(exampleFor(sample(), 'week.js')).toContain("from './week.js'");
    expect(exampleFor(sample(), 'a.css')).toContain('--notes-primary');
  });
});
