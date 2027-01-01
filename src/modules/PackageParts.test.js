import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renamed } from './installQuestions';
import { About } from './PackageParts';

const was = { version: '1.0.0', name: 'Quick note', permissions: [] };
const zip = { id: 'quick-note', name: 'Quick note', version: '1.0.1', permissions: [], slots: [{ type: 'page', title: 'Quick note' }], installed: was };
const about = (info) => renderToStaticMarkup(createElement(About, { info }));

describe('a package that takes the place of a module with another name', () => {
  it('says which one that is', () => {
    expect(about({ ...zip, name: 'Recipe box' })).toContain('Replaces Quick note 1.0.0 for everyone. ID: quick-note');
  });
  it('has nothing to say when it is called the same, or is new', () => {
    expect(about(zip)).not.toContain('Replaces');
    expect(about({ ...zip, name: 'Recipe box', installed: null })).not.toContain('Replaces');
  });
  it('goes by the names that people see', () => {
    expect(renamed({ ...zip, name: 'Recipe box', installed: { ...was, name: 'Notiz', name_localized: { en: 'Recipe box' } } })).toBe(false);
    expect(renamed({ ...zip, installed: { ...was, name_localized: { en: 'Recipe box' } } })).toBe(true);
  });
});
