import { describe, expect, it } from 'vitest';
import { check, checkAsk } from './answers.js';
import { compareMaths } from './maths.js';

const all = (typed, answer) => typed.map((t) => check(t, answer));
const ask = (question, want) => (typed) => checkAsk(typed, { question, want, answer: '' });
/** Every text in `right` is right for the answer, and none in `wrong` is even close. */
const judges = (answer, right, wrong = []) => expect([answer, right.filter((t) => check(t, answer) !== 'right'), wrong.filter((t) => check(t, answer) !== 'wrong')]).toEqual([answer, [], []]);

describe('typed numbers', () => {
  it('are right however they are written', () => {
    judges('12.50', ['12.5', '12.50', '12,5', '12.500', '12.50.', '= 12.5'], ['12.05', '125']);
    judges('0.5', ['.5', '0,5', '0.50'], ['.05', '5']);
    judges('5,000,000', ['5000000', '5 000 000', '5.000.000', '5,000,000.0'], ['500000']);
    judges('1000', ['1.000', '1,000', '1 000'], ['1', '100']);
    judges('−5', ['-5', '−5', '-5.0'], ['5', '−50']);
    judges('007', ['007'], ['7']);
  });
  it('are close when the point may be one of thousands', () => {
    expect(all(['3.125', '3125', '3,125', '3.12'], '3.125')).toEqual(['right', 'close', 'right', 'wrong']);
    expect(all(['8.848 m', '8848 m', '8848m', '8848'], '8.848 m')).toEqual(['right', 'close', 'close', 'wrong']);
  });
  it('keep their unit', () => {
    judges('$12.50', ['$12.5', '$ 12.50', '12.50 dollars', '12.5$'], ['12.50', '€12.50']);
    judges('5 kg', ['5.0 kg', '5kg', '5 kg.', '5 kilograms'], ['5', '5 g', '50 kg']);
    judges('45 cm²', ['45 cm2', '45cm²', '45 cm^2', '45 sq cm', '45 square cm'], ['45 cm', '45 cm³']);
    judges('60 km/h', ['60km/h', '60.0 km/h'], ['60 km', '60 m/h']);
    judges('7 h 30 min', ['7h30min', '7 h 30 min', '7h 30min'], ['7 h 3 min', '7 h']);
    judges('45%', ['45 %', '45 percent', '45.0%'], ['45']);
  });
  it('are close in another form', () => {
    expect(all(['3/4', '³⁄₄', '¾', '6/8', '0.75', '3/5'], '³⁄₄')).toEqual(['right', 'right', 'right', 'close', 'close', 'wrong']);
    expect(all(['2 3/4', '2¾', '11/4', '2.75', '23/4'], '2 ³⁄₄')).toEqual(['right', 'right', 'close', 'close', 'wrong']);
    expect(all(['1/2', '0.5', '2/4', '2'], '½ or 0.5')).toEqual(['right', 'right', 'close', 'wrong']);
    expect(all(['12.5', '13'], '12.50 (rounded)')).toEqual(['right', 'wrong']);
  });
  it('aren’t dates, times, versions or roots', () => {
    judges('3.10.', ['3.10.'], ['3.1.', '3.1']);
    judges('4.20 p.m.', ['4.20 pm', '4:20 p.m.'], ['4.2 p.m.', '4.20 a.m.']);
    judges('v1.10', ['v1.10'], ['v1.1']);
    judges('√2/2', ['√2/2', '√2 / 2'], ['√3/3', '√1', '2/2']);
  });
});

describe('what stands around a gap', () => {
  it('may be typed with the answer', () => {
    expect(['12.5', '$12.50', 'S$12.50', '12.50 dollars', '$12', '€12.50', '$'].map(ask('How much?<br>Answer: ${{}}', '12.50'))).toEqual(['right', 'right', 'right', 'right', 'wrong', 'wrong', 'wrong']);
    expect(['45', '45 cm2', '45cm²', '45 cm^2', '45 cm².', '45 cm', '46 cm²'].map(ask('Area: {{}} cm² or so', '45'))).toEqual(['right', 'right', 'right', 'right', 'right', 'wrong', 'wrong']);
    expect(['83', '83º', '83 degrees', '∠ADC=83°', '84°'].map(ask('Answer: ∠ADC = {{}}°', '83'))).toEqual(['right', 'right', 'right', 'right', 'wrong']);
    expect(['2¾ kg', '2 3/4 kg', '23/4 kg'].map(ask('{{}} kg', '2 ³⁄₄'))).toEqual(['right', 'right', 'wrong']);
    expect(['18π cm', '18 pi cm', '18 cm'].map(ask('{{}}π cm', '18'))).toEqual(['right', 'right', 'wrong']);
    expect(['−5 °C', '-5', '5'].map(ask('−{{}} °C', '5'))).toEqual(['right', 'right', 'right']);
    expect(['4.20', '4:20 pm', '4.20 p.m.', '4.2', '4.20 a.m.'].map(ask('at {{}} p.m. sharp', '4.20'))).toEqual(['right', 'right', 'right', 'wrong', 'wrong']);
    expect(['ihn', 'ihm'].map(ask('Ich sehe {{}} am Montag', 'ihn'))).toEqual(['right', 'wrong']);
    expect(['7', 'seven', '8'].map(ask("It is {{}} o'clock", '7, seven'))).toEqual(['right', 'right', 'wrong']);
    expect(checkAsk('5', { question: 'x', answer: '5.0', want: undefined })).toBe('right');
  });
  it('is no part of it otherwise', () => {
    expect(['go', 'I go to', 'go to school', 'went to', 'I'].map(ask('I {{|verb}} to school', 'go'))).toEqual(['right', 'right', 'right', 'wrong', 'wrong']);
    expect(['-5', '5'].map(ask('Answer - {{}}', '5'))).toEqual(['wrong', 'right']);
    expect(['は', '私は', 'が'].map(ask('私{{}}学生です。', 'は'))).toEqual(['right', 'wrong', 'wrong']);
  });
});

describe('typed sums', () => {
  it('don’t mind spaces, signs, brackets and the order of what is added', () => {
    judges('5n + 3', ['5n+3', '3 + 5n', '5×n + 3', '5 x n + 3', 'n*5 + 3', '(5n + 3)', '5n + 3.'], ['5n - 3', '3n + 5', '53', '5n']);
    judges('5n − 3', ['5n-3', '-3+5n'], ['3-5n', '5n+3']);
    judges('(s + 157)/3', ['(157+s)/3', '(s + 157) ÷ 3'], ['s + 157/3']);
    judges('3b/8', ['(3b)/8', '3b ÷ 8', '3/8 b', '3 x b/8'], ['8b/3']);
    judges('30 − a/3', ['30-(a/3)', '30 - a÷3'], ['(30-a)/3']);
    judges('y/5', ['1/5 y', 'y÷5'], ['5/y', 'y', '5']);
    judges('3 × 4', ['3x4', '3*4', '3 × 4'], ['3+4', '34']);
    judges('n = 6', ['6', 'n=6', '6 = n'], ['m = 6', '7']);
    judges('−', ['-', '−'], ['+']);
  });
  it('and powers and equations can be typed on any keyboard', () => {
    judges('5²', ['5^2', '5²'], ['52', '25']);
    judges('2⁵', ['2^5'], ['25']);
    judges('10⁻³', ['10^-3', '10^(-3)'], ['10-3', '103', '10^3']);
    judges('6.02 × 10²³', ['6.02 x 10^23', '6.02*10^23'], ['6.02 x 1023']);
    judges('3x² + 2', ['3x2 + 2', '3x^2+2'], ['3x+2', '2x² + 3']);
    judges('4x⁴', ['4x4', '4x^4'], ['4x']);
    judges('a² + 2ab + b²', ['a^2+2ab+b^2', 'b²+2ab+a²'], ['a²+b²']);
    judges('y = mx + c', ['y=mx+c', 'mx+c'], ['y=mc+x']);
    judges('E = mc²', ['E=mc^2', 'e=mc2'], ['E=mc']);
    judges('x ≥ 5', ['x>=5', 'x≥5'], ['x<=5', 'x>5']);
  });
  it('are nothing else: words stay words', () => {
    for (const [typed, answer] of [['everyday', 'every day'], ['e mail', 'e-mail'], ['or/and', 'and/or'], ['4:15', '16:30'], ['5', 'five'], ['', '']]) expect(compareMaths(typed, answer) || null).toBe(null);
    judges('24-12', ['24-12', '24.12'], ['12-24']);
    judges('C-E-G', ['C–E–G', 'C E G'], ['C-G-E']);
    judges('B-12', ['B 12', 'b-12'], ['B-6']);
    judges('3-D', ['3D', '3 D']);
    judges('24.12.2026', ['24-12-2026'], ['24.12.2025']);
    judges('(555) 123-4567', ['555-123-4567'], ['555-123-4568']);
    judges('e2-e4', ['e2 e4'], ['e4-e2']);
    judges('-s', ['s', '-s'], ['-ed']);
    judges('y / e', ['y', 'e', 'y/e', 'e, y'], ['o']);
    judges('B+', ['B +', 'b+'], ['B', 'B-', 'A+']);
    judges('Ca²⁺', ['Ca2+'], ['Ca']);
    judges('mother-in-law', ['mother in law'], ['mother-law-in']);
  });
  it('nor what only looks like one', () => {
    judges('1人/ひとり', ['1人', 'ひとり', '1人/ひとり'], ['2人']);
    judges('100°C/212°F', ['100°C', '212°F', '100 °C'], ['212°C']);
    judges('1 mile/1.6 km', ['1 mile', '1.6 km', '1.60 km'], ['1 km']);
    judges('siete/7', ['siete', '7'], ['8']);
    judges('5pm/17:00', ['5pm', '5 p.m.', '17:00'], ['5 am']);
    judges('2个/两个', ['2个', '两个']);
    judges('first/1st', ['first', '1st'], ['2nd']);
    judges('10 kg/22 lb', ['10 kg', '22 lb'], ['22 kg']);
    judges('3G/4G', ['3G', '4G'], ['5G']);
    judges('120/80 mmHg', ['120/80 mmHg', '120/80mmHg'], ['3/2 mmHg', '60/40 mmHg']);
    judges('3/3', ['3/3'], ['5/5', '1']);
    judges('10/1', ['10/1'], ['10', '1/10']);
    judges('WWI (1914–1918)', ['WWI', 'WWI 1914-1918', 'WWI (1914-1918)']);
    judges('pH (7.35–7.45)', ['pH 7.35-7.45', 'pH']);
    judges('Fe(3+)', ['Fe3+', 'Fe(3+)', 'Fe³⁺']);
    judges('5 × (−3)', ['5 × -3', '5x(-3)', '5 * (-3)'], ['5 + 3']);
    judges('4a + (−3b)', ['4a + -3b', '4a+(-3b)']);
    judges('3 + (x + 2)', ['3 + x + 2', '3+(x+2)']);
    judges('2(x + 3)', ['2(x+3)', '2(3 + x)', '2 × (x + 3)'], ['2x + 3']);
    judges('S + O + V', ['S+O+V', 's + o + v'], ['V+O+S', 'S+V+O']);
    judges('N + adj', ['N+adj'], ['adj + N']);
    judges('Dm7–G7–C', ['Dm7-G7-C'], ['C-G7-Dm7', 'G7-Dm7-C']);
    judges('a = b', ['a=b'], ['b = a']);
    judges('a - b', ['a-b'], ['a = b', 'b = a']);
    judges('F = ma', ['F=ma', 'ma'], ['a', 'F']);
    judges('2H₂O = 2H₂ + O₂', ['2H2O = 2H2 + O2'], ['2H2 + O2 = 2H2O']);
    judges('1 kg', ['1kg', '1.0 kg'], ['kg']);
    judges('1s', ['1s'], ['s']);
    judges('1A', ['1a'], ['A']);
    judges('n + 3', ['1n+3', '3 + n', '3+1n']);
    judges('1.609', ['1,609', '1.6090'], ['16.09', '160.9']);
    judges('==', ['=='], ['===', '=']);
    judges('===', ['==='], ['==']);
  });
  it('take no time with long or odd texts', () => {
    const start = performance.now();
    for (const text of ['1'.repeat(400), '1,'.repeat(200), '(('.repeat(200), '1 '.repeat(200), '+1'.repeat(200), `${'1'.repeat(59)}x`, '(a+'.repeat(20), 'x '.repeat(30), '(((a)))'.repeat(8)]) check(text, text);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
