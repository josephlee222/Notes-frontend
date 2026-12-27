import { describe, expect, it } from 'vitest';
import { rehypeBoxNames } from './boxNames';

const text = (value) => ({ type: 'text', value });
const el = (tagName, ...children) => ({ type: 'element', tagName, properties: {}, children });
const box = () => el('input');

describe('rehypeBoxNames', () => {
  it('calls a tick box what is beside it, without what is nested below', () => {
    const [outer, inner] = [box(), box()];
    rehypeBoxNames()(el('root', el('ul', el('li', outer, text(' Buy '), el('strong', text('milk')), text('\n'), el('ul', el('li', inner, text(' semi-skimmed')))))));
    expect(outer.properties.ariaLabel).toBe('Buy milk');
    expect(inner.properties.ariaLabel).toBe('semi-skimmed');
  });
  it('finds it in a paragraph, and leaves an empty one alone', () => {
    const [loose, empty] = [box(), box()];
    rehypeBoxNames()(el('root', el('ul', el('li', el('p', loose, text(' Bread'))), el('li', empty))));
    expect(loose.properties.ariaLabel).toBe('Bread');
    expect(empty.properties).toEqual({});
  });
  it('does not give an outer line without a box the one of a nested line', () => {
    const inner = box();
    rehypeBoxNames()(el('root', el('ul', el('li', text('Shop'), el('ul', el('li', inner, text(' Eggs')))))));
    expect(inner.properties.ariaLabel).toBe('Eggs');
  });
});
