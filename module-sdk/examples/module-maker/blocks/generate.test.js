// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import * as kitFile from '../made/kit.js';
import { addPlace } from '../model/project.js';
import { BLOCKS, blockOf, CATEGORIES } from './catalogue.js';
import { codeFrom } from './generate.js';
import { KIT } from './kitNames.js';
import { b, data_, item, n, project, run, savedAs, txt, under, unknownNames, words } from './testing.js';
import { contentsOf } from './toolbox.js';

const P = project();
const code = (...tops) => codeFrom(savedAs(...tops), { project: P, name: 'main' });
const body = (out) => out.code.split('\n').slice(3, -2).map((line) => line.slice(2)).join('\n');
/** The code of blocks that run when something in the list of books is pressed. */
const inList = (...blocks) => body(code(under(b('when_pressed', { PART: 'remove' }), ...blocks)));
const shown = (value) => inList(b('log', { VALUE: value })).replace(/^console\.log\((.*)\);$/s, '$1');

describe('every block', () => {
  const at = { project: P, name: 'main' };
  const all = CATEGORIES.flatMap(({ id }) => contentsOf(id, at)).filter((one) => one.kind === 'block');
  for (const { kind: _, ...block } of all) {
    it(`${block.type} as it lies in the toolbox`, async () => {
      const { is } = blockOf(block.type);
      const say = b('say', { TEXT: words('Hi') });
      const top = is === 'when' ? under(block, say) : under(b('when_pressed', { PART: 'remove' }), is === 'value' ? b('log', { VALUE: block }) : block, say);
      const out = code({ ...top, id: 'top' });
      expect(unknownNames(out.code)).toEqual([]);
      expect(out.code.match(/^import/gm)).toHaveLength(1);
      expect(out.code).not.toMatch(/\0|undefined|\[object/);
      // (A new block may say that something is missing in it, never that something is wrong.)
      const fits = ['leave_loop', 'went_wrong', 'result', 'run'];
      if (!fits.includes(block.type)) expect(out.problems.filter((p) => p.level === 'error')).toEqual([]);
      const world = await run(out.code, { answers: { confirm: true, ask: 'Momo', choose: 'Small' } });
      if (is !== 'when' && block.type !== 'wait') await world.press('remove', world.data.books[0], 0);
    });
  }
  it('is written, and every name of the kit is known', () => {
    expect(BLOCKS.filter((one) => codeFrom(savedAs(one.is === 'when' ? { ...b(one.type), next: { block: b('back') } } : b(one.type)), { project: P, name: 'main' }).problems.some((p) => /newer version/.test(p.text))).map((one) => one.type)).toEqual([]);
    expect([...KIT].sort()).toEqual(Object.keys(kitFile).filter((name) => name !== 'FUNCTIONS').sort());
  });
});

describe('code that a person would write', () => {
  it('for the first steps', () => {
    const out = code(
      under(b('when_pressed', { PART: 'add' }), b('change_data', { DATA: 'glasses', BY: n(1) }), b('if', { IF0: b('compare', { A: data_('glasses'), OP: '=', B: data_('goal') }), DO0: [b('say', { TEXT: words('Goal reached!') })] })),
      under(b('when_opens'), b('if', { IF0: b('is_empty', { VALUE: data_('draft') }), DO0: [b('hide', { PART: 'title' })], ELSE: [b('show', { PART: 'title' }), b('focus', { PART: 'title' })] }, { extraState: { else: true } })),
    );
    expect(out.problems).toEqual([]);
    expect(out.code).toMatchInlineSnapshot(`
      "import { data, empty, part, toast, when } from './kit.js';

      when.pressed('add', () => {
        data.glasses += 1;
        if (data.glasses === data.goal) toast('Goal reached!');
      });

      when.opens('main', () => {
        if (empty(data.draft)) {
          part('title').hide();
        } else {
          part('title').show();
          part('title').focus();
        }
      });
      "
    `);
  });
  it('with brackets only where they are needed', () => {
    const sum = (A, OP, B) => b('maths', { A, OP, B });
    expect(shown(sum(sum(n(1), '+', n(2)), '*', n(3)))).toBe('(1 + 2) * 3');
    expect(shown(sum(n(1), '+', sum(n(2), '*', n(3))))).toBe('1 + 2 * 3');
    expect(shown(sum(n(1), '-', sum(n(2), '-', n(3))))).toBe('1 - (2 - 3)');
    expect(shown(sum(n(1), '+', sum(n(2), '+', n(3))))).toBe('1 + 2 + 3');
    expect(shown(sum(n(8), '/', sum(n(4), '*', n(2))))).toBe('8 / (4 * 2)');
    expect(shown(sum(n(-2), '**', n(2)))).toBe('(-2) ** 2');
    expect(shown(b('not', { A: b('compare', { A: data_('glasses'), OP: '<', B: n(3) }) }))).toBe('data.glasses >= 3');
    expect(shown(b('not', { A: b('and_or', { A: data_('loud'), OP: 'and', B: data_('loud') }) }))).toBe('!(data.loud && data.loud)');
    expect(shown(b('and_or', { A: b('and_or', { A: data_('loud'), OP: 'or', B: data_('loud') }), OP: 'and', B: data_('week') }))).toBe('(data.loud || data.loud) && data.week.length > 0');
  });
  it('about what is pressed in a list', () => {
    expect(inList(b('if', { IF0: b('ask_yes', { TITLE: words('Delete “{title}”?'), OK: words('Delete'), LOOK: 'danger' }), DO0: [b('remove_undo', { THING: item(), DATA: 'books', TEXT: words('{title} was deleted') })] }))).toMatchInlineSnapshot(`
      "if (await confirm('Delete “{title}”?', { ok: 'Delete', danger: true, item })) {
        const at = data.books.findIndex((one) => one.id === item.id);
        if (at >= 0) {
          const [gone] = data.books.splice(at, 1);
          toast('{title} was deleted', { item, undo: () => data.books.splice(at, 0, gone) });
        }
      }"
    `);
    expect(inList(b('if', { IF0: b('not', { A: b('ask_yes', { TITLE: words('Sure?'), OK: words('OK') }) }), DO0: [b('stop')] }), b('remove_thing', { THING: item(), DATA: 'books' }))).toMatchInlineSnapshot(`
      "if (!(await confirm('Sure?'))) return;
      data.books = data.books.filter((one) => one.id !== item.id);"
    `);
  });
  it('about a note that a list gave: its text is read first, or adding to it would write over all of it', () => {
    expect(inList(b('note_append', { TEXT: txt('Done'), NOTE: b('given') }))).toBe("await notes.change(await notes.get(given().id), (one) => ({ content: [one.content, 'Done'].filter(Boolean).join('\\n') }));");
    expect(shown(b('note_get', { WHAT: 'content', NOTE: b('given') }))).toBe('(await notes.get(given()?.id)).content');
  });
  it('about a new day: a screen of one place misses it when another is opened first, and what is shared does not', () => {
    const logic = savedAs(under(b('when_new_day'), b('reset', { DATA: 'glasses' })));
    const said = (made, name) => codeFrom(logic, { project: made, name }).problems.map((p) => p.level);
    const both = addPlace(project(), 'block');
    expect([said(project(), 'main'), said(both, 'main'), said(both, 'shared')]).toEqual([[], ['warning'], []]);
  });
  it('about notes', () => {
    expect(inList(b('note_new', { TITLE: data_('draft'), TEXT: txt(''), LABEL: data_('draft'), THEN: 'keep' }), b('note_open', { NOTE: item('made') }))).toMatchInlineSnapshot(`
      "const made = await notes.create({ title: data.draft, tags: [data.draft].filter(Boolean) });
      await ui.openNote(made.id);"
    `);
    expect(inList(b('note_new', { TITLE: words('Water'), TEXT: words('{glasses} glasses'), LABEL: txt('Health'), THEN: 'open' }), b('for_each', { VAR: 'page', LIST: b('notes_find', { LABEL: txt('Health'), QUERY: txt('') }), DO: [b('note_append', { TEXT: txt('Done'), NOTE: item('page') })] }))).toMatchInlineSnapshot(`
      "const made = await notes.create({ title: t('Water'), content: t('{glasses} glasses'), tags: ['Health'] });
      await ui.openNote(made.id);
      for (const page of (await notes.list({ label: 'Health', limit: 200 })).notes) {
        await notes.change(await notes.get(page.id), (one) => ({ content: [one.content, 'Done'].filter(Boolean).join('\\n') }));
      }"
    `);
  });
});
