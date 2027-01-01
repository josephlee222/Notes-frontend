import { describe, expect, it } from 'vitest';
import { makeSteps } from './steps.js';

describe('the steps of typing', () => {
  it('are words and lines, not letters', () => {
    const steps = makeSteps();
    const type = (from, text) => steps.next({ kind: 'type', from, to: from + text.length, text });
    expect([type(0, 'a'), type(1, 'b'), type(2, '\n'), type(3, 'c')]).toEqual(['1', '1', '1', '2']);
    expect(type(9, 'x')).toBe('3');
    expect(steps.next({ kind: 'delete', from: 9, to: 9 })).toBe('4');
    expect(steps.next({ kind: 'delete', from: 8, to: 8 })).toBe('4');
    expect(steps.next({ kind: 'other', from: 8, to: 20, text: 'pasted' })).toBe('5');
    expect(type(20, 'a')).toBe('6');
  });
  it('can be held together', () => {
    const steps = makeSteps();
    steps.together(() => {
      expect(steps.next({ kind: 'other', from: 0, to: 3 })).toBe('1');
      expect(steps.next({ kind: 'other', from: 50, to: 60 })).toBe('1');
    });
    expect(steps.next({ kind: 'type', from: 60, to: 61, text: 'a' })).toBe('2');
  });
});
