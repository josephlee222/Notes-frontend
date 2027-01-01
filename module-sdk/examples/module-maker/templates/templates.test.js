// The templates as a person gets them, in each language: whole, without mistakes, translated, and with blocks that do what they should.
import { parse } from 'acorn';
import { afterAll, describe, expect, it } from 'vitest';
import { check } from '../../../rules.mjs';
import { speak } from '../../../kit/texts.js';
import { ICONS } from '../ui/icons/icons.js';
import { packageFiles, textFiles } from '../model/generate.js';
import { codeOf } from '../model/logic.js';
import { codeProblems, problemsOf } from '../model/problems.js';
import { LANGUAGES, partNames, partsOf, tidy } from '../model/project.js';
import { progressOf, textsOf } from '../model/words.js';
import { TEMPLATES } from './index.js';
import { OUTLINES } from './outlines.js';

globalThis.document ??= { documentElement: {} }; // (the language of the page is set there)
const OWN = TEMPLATES.filter((template) => template.id !== 'blank');
const load = async (template, language = 'en') => {
  await speak(language, { ja: {}, 'zh-Hans': {}, 'zh-Hant': {} });
  return template.load();
};
afterAll(() => speak('en'));
const said = (list) => list.filter((p) => p.level !== 'hint').map((p) => `${p.level} ${p.where}: ${p.text}`);

describe.each(OWN)('the template $name', (template) => {
  it.each(LANGUAGES)('is whole in %s', async (language) => {
    const project = await load(template, language);
    expect(project.language).toBe(language);
    expect(project.languages).toEqual(LANGUAGES.filter((l) => l !== language));
    expect(tidy(structuredClone(project))).toEqual(project);
    expect(said(problemsOf(project))).toEqual([]);
    expect(said(await codeProblems(project))).toEqual([]);
    for (const l of project.languages) expect(progressOf(project, l), l).toMatchObject({ missing: [], wrong: [] });
  });
  it('makes a package that can be installed, and code that can be read', async () => {
    const project = await load(template);
    const files = packageFiles(project, { kit: 'export {};', styles: '' });
    expect(check(files)).toMatchObject({ errors: [], warnings: [] });
    for (const [name, body] of textFiles(project)) if (name.endsWith('.js')) expect(() => parse(body, { ecmaVersion: 'latest', sourceType: 'module' }), name).not.toThrow();
  });
  it('has blocks without a mistake, each with its own id', async () => {
    const project = await load(template, 'ja');
    for (const [name, { use, blocks }] of Object.entries(project.logic)) {
      expect(codeOf(project, name).problems, name).toEqual([]);
      if (use !== 'blocks') continue;
      const ids = [...JSON.stringify(blocks).matchAll(/"id":"([^"]+)"/g)].map(([, id]) => id);
      expect(new Set(ids).size, name).toBe(ids.length);
    }
  });
  it('has names that are words, and a name, a colour and a summary', async () => {
    const project = await load(template);
    expect(partNames(project).filter((name) => /\d$/.test(name))).toEqual([]);
    expect(project).toMatchObject({ color: template.color, name: template.name });
    expect(project.icon.d && project.summary).toBeTruthy();
    expect(partsOf(project).filter((p) => p.props.icon && !p.props.icon.d)).toEqual([]);
  });
  it('has no text that only changes its language half', async () => {
    const english = await load(template);
    const ja = await load(template, 'ja');
    expect(textsOf(ja).map(({ text }) => text).filter((text) => text in english.words.ja && english.words.ja[text] !== text)).toEqual([]);
  });
});

it('the outlines are those of the icons', () => {
  expect(Object.entries(OUTLINES).filter(([name, d]) => ICONS.find(([one]) => one === name)?.[3] !== d).map(([name]) => name)).toEqual([]);
});
