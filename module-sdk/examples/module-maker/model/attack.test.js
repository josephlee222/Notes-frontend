// Projects that are broken in every way, as from a file that somebody worked on by hand: what tidy() makes of them has to go through everything that the maker does with one.
import { describe, expect, it } from 'vitest';
import { check } from '../../../rules.mjs';
import { b, project as sample, savedAs, under, words } from '../blocks/testing.js';
import { prepare } from '../code/transform.js';
import { problemsOf } from './problems.js';
import { usesOf } from '../data/uses.js';
import { FORMAT } from './names.js';
import { makeRun } from '../preview/run.js';
import { packageFiles, textFiles } from './generate.js';
import { putOwn, takePart, unknownIn } from './own.js';
import * as code from './ownCode.js';
import { addPlace, addScreen, copyScreen, partNames, partsOf, renameData, renamePart, renameScreen, setFile, setLogic, setPicture, tidy } from './project.js';
import { permissionsOf } from './uses.js';
import { progressOf, textsOf } from './words.js';

const ODD = [null, undefined, 0, -1, 1e308, Number.NaN, '', ' ', 'x', '__proto__', 'constructor', 'toString', "it's \"so\" \\ \n</script><!-- ${x} ` */ //", '😀👨‍👩‍👧', '\ud83d', '{glasses', '{{}} {constructor} {__proto__.x}', 'مرحبا \u202e', '\u2028\u2029\0', 'x'.repeat(5000), 'data:image/png;base64,%%%', 'm²', 'x½', '../../x.js', 'kit.js', [], {}, [null], [[]], [{ type: 'text' }], { type: 'list', parts: [{ type: 'list', parts: 7 }] }, true, false, ['a', 3, null], { block: null }, { shadow: 3, block: { type: 'say' } }];

/** The same numbers each time. */
function dice(seed) {
  let s = seed;
  const next = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  return { next, of: (list) => list[Math.floor(next() * list.length)] };
}
function full() {
  let p = sample();
  for (const place of ['block', 'panel', 'action']) p = addPlace(p, place);
  p = setLogic(p, 'main', { use: 'blocks', blocks: savedAs(under(b('when_pressed', { PART: 'add' }), b('change_data', { DATA: 'glasses', BY: b('number', { NUM: 1 }) }), b('say', { TEXT: words('{glasses} glasses') }))) });
  p = setLogic(p, 'book', { use: 'code', text: "import { data } from './kit.js';\ndata.goal = 3;\n" });
  p = setPicture(setFile(p, 'week.js', 'export const week = 7;\n'), 'cat.webp', 'data:image/webp;base64,UklGRg==');
  return { ...p, words: { ja: { '{glasses} glasses': '{glasses}杯' } } };
}
/** One with some of it replaced by something else, or with more in it. */
function broken(project, seed) {
  const d = dice(seed);
  const raw = JSON.parse(JSON.stringify(project));
  for (let n = 0; n < 1 + seed % 6; n++) {
    let at = raw;
    for (let deep = Math.floor(d.next() * 9); deep > 0; deep--) {
      const inner = Object.values(at).filter((v) => v && typeof v === 'object');
      if (!inner.length) break;
      at = d.of(inner);
    }
    const key = d.next() < 0.75 && Object.keys(at).length ? d.of(Object.keys(at)) : d.of(['__proto__x', 'constructor', 'm²', 'page', 'a b', 'kit.js', 'Week.js', '0']);
    if (Array.isArray(at) && !/^\d+$/.test(key)) at.push(structuredClone(d.of(ODD)));
    else at[key] = structuredClone(d.of(ODD));
  }
  return JSON.parse(JSON.stringify(raw));
}
const kit = { kit: 'export const start = () => {};\n', styles: '' };

describe('a broken project', () => {
  it('goes through all that is done with one', () => {
    const first = full();
    expect(tidy(first)).toEqual(first);
    for (let seed = 1; seed <= 200; seed++) {
      const raw = broken(first, seed);
      const says = () => `seed ${seed}`;
      if (raw.format > FORMAT) continue;
      let p;
      try {
        p = tidy(raw);
        expect(tidy(JSON.parse(JSON.stringify(p))), says()).toEqual(p);
        expect(new Set(partNames(p)).size).toBe(partNames(p).length);
        const texts = textsOf(p);
        for (const l of p.languages) progressOf(p, l, texts);
        permissionsOf(p);
        problemsOf(p);
        for (const name of Object.keys(p.data)) usesOf(p, name);
        const own = Object.values(p.logic).some((l) => l.use === 'code' && l.text !== first.logic.book.text) || p.files['week.js'] !== first.files['week.js'] || Object.keys(p.files).length > 1;
        const { errors } = prepare(new Map([...textFiles(p), ['kit.js', kit.kit]]));
        if (!own) expect(errors, says()).toEqual([]);
        for (const place of Object.keys(p.places)) makeRun(p, { place, language: 'ja', ...kit, prepare });
        const said = check(packageFiles(p, kit)).errors.filter((e) => !/version|language|network|"id"|template|author|summary|"name"|title/.test(e));
        expect(said, says()).toEqual([]);
        const [data, part, screen] = [Object.keys(p.data)[0], partNames(p)[0], Object.keys(p.screens)[0]];
        if (data) renameData(p, data, 'renamed');
        if (part) renamePart(p, part, 'renamed');
        renameScreen(p, screen, 'renamed');
        copyScreen(addScreen(p, Object.keys(p.places)[0], '😀').project, screen);
        unknownIn(raw);
        for (const { name } of partsOf(p)) {
          const { own } = takePart(p, name, { code });
          expect(tidy(own), says()).toEqual(own);
          for (const other of [p, first]) expect(new Set(partNames(putOwn(other, own, { screen: Object.keys(other.screens)[0] }, { code }).project)).size).toBe(partNames(other).length + partNames(own).length);
        }
      } catch (e) {
        e.message = `${says()}: ${e.message}`;
        throw e;
      }
    }
  });
});
