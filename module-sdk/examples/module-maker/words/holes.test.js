import { describe, expect, it } from 'vitest';
import { fixHoles, plainHoles } from './holes.js';

const TEXT = '{count} of {goal} glasses';

describe('what stands in {…}, put right', () => {
  it('has the brackets of every keyboard', () => {
    expect(plainHoles(TEXT, '｛goal｝杯中{{count}}杯')).toBe('{goal}杯中{count}杯');
    expect(plainHoles('{{n}} is {n}', '{{n}}は{n}')).toBe('{{n}}は{n}');
  });
  it('gets its names back', () => {
    expect(fixHoles(TEXT, '{gaol}杯中{cuont}杯')).toBe('{goal}杯中{count}杯');
    expect(fixHoles(TEXT, '{目標}杯中{count}杯')).toBe('{goal}杯中{count}杯');
    expect(fixHoles(TEXT, 'goal杯中（count）杯')).toBe('{goal}杯中{count}杯');
    expect(fixHoles(TEXT, '{goal}杯')).toBe('{goal}杯{count}');
  });
  it('loses what is too many', () => {
    expect(fixHoles('Hello', 'Hola {name} amigo')).toBe('Hola amigo');
  });
  it('leaves what is right', () => {
    expect(fixHoles(TEXT, '{goal}杯中{count}杯')).toBe('{goal}杯中{count}杯');
    expect(fixHoles('{goal - n} {plural(goal - n, "glass", "glasses")} to go', 'あと{goal - n}杯')).toBe('あと{goal - n}杯');
  });
});
