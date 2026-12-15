import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMath from './remarkMath';

const proc = unified().use(remarkParse).use(remarkMath);
const maths = (md) => {
  const out = [];
  const walk = (n) => {
    if (n.type === 'inlineMath' || n.type === 'math') out.push(n.value);
    n.children?.forEach(walk);
  };
  walk(proc.runSync(proc.parse(md)));
  return out;
};

describe('remarkMath (money-safe)', () => {
  it('keeps ordinary inline and display maths', () => {
    expect(maths('Area $\\pi r^2$ here')).toEqual(['\\pi r^2']);
    expect(maths('$x$, $y$.')).toEqual(['x', 'y']);
    expect(maths('$2x$ and $10$')).toEqual(['2x', '10']);
    expect(maths('a $$\\sum_i x_i$$ b')).toEqual(['\\sum_i x_i']);
    expect(maths('$$\nE = mc^2\n$$')).toEqual(['E = mc^2']);
    expect(maths('$a$b')).toEqual(['a']);
  });
  it('leaves prices as text', () => {
    expect(maths('found S$12 million of goods and fined S$43,000.')).toEqual([]);
    expect(maths('It costs $5 and $10 later.')).toEqual([]);
    expect(maths('Between $5 and $ 10')).toEqual([]);
    expect(maths('Pay $ 5 then $x$')).toEqual(['x']);
  });
  it('keeps the dollars in the text', () => {
    const tree = proc.runSync(proc.parse('fined S$43,000 and S$12 m'));
    expect(tree.children[0].children.map((n) => n.value).join('')).toBe('fined S$43,000 and S$12 m');
  });
});
