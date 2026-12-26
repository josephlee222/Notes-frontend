import { describe, expect, it, vi } from 'vitest';

vi.mock('../hooks', () => ({}));
vi.mock('../sync', () => ({}));
vi.mock('../db', () => ({}));
const { atComma, choiceOf, finish, LIMIT_MAX, unusedLabels, withTyped } = await import('./useLabelLimit');

const known = ['Work', 'Work/Clients', '仕事', 'Rome, Italy', 'A／B'];

describe('labels typed for an AI app', () => {
  it('count without being confirmed', () => {
    expect(withTyped([], 'Trips', known)).toEqual(['Trips']);
    expect(withTyped(['Trips'], '  ', known)).toEqual(['Trips']);
    expect(withTyped(['Trips'], 'trips', known)).toEqual(['Trips']);
  });

  it('are saved with the one that is still in the field', () => {
    const typed = (labels, text) => ({ ...choiceOf(labels), only: true, text });
    expect(finish(typed(null, 'work'), known)[0]).toEqual(['Work']);
    expect(finish(typed(['Trips'], 'Home, Rome, Italy'), known)[0]).toEqual(['Trips', 'Home', 'Rome', 'Italy']);
    expect(finish({ ...typed(['Trips'], 'Home'), only: false }, known)[0]).toBe(null); // All notes was chosen after all
    expect(finish(choiceOf(null), known)[0]).toBe(null);
  });

  it('are asked for when there are none, instead of letting the app see everything', () => {
    const [labels, next] = finish({ ...choiceOf(null), only: true, text: ' , ' }, known);
    expect(labels).toBe(undefined);
    expect(next).toMatchObject({ only: true, labels: [], text: '', asked: true });
    // The server's answer for a limit it can't read any more: not a "yes" to all notes.
    expect(finish(choiceOf([]), known)[0]).toBe(undefined);
    const many = Array.from({ length: LIMIT_MAX }, (_, i) => `l${i}`);
    expect(finish(choiceOf(many), known)[0]).toHaveLength(LIMIT_MAX);
    expect(finish({ ...choiceOf(many), text: 'one more' }, known)[0]).toBe(undefined);
  });

  it('are spelled like the ones there are', () => {
    expect(withTyped([], 'work／clients', known)).toEqual(['Work/Clients']);
    expect(withTyped([], ' New / Trips ', known)).toEqual(['New/Trips']);
    expect(withTyped([], 'a／b', known)).toEqual(['A／B']);
  });

  it('are parted at commas, the Japanese and Chinese ones too', () => {
    expect(withTyped(['Old'], 'work, 仕事、旅行，,', known)).toEqual(['Old', 'Work', '仕事', '旅行']);
    expect(withTyped([], 'rome, italy', known)).toEqual(['Rome, Italy']);
  });

  it('are told apart from the ones there are, also before they are confirmed', () => {
    const unused = (labels, text, more) => unusedLabels({ labels, text, ...more }, known);
    expect(unused(['work', 'Trips'], '')).toEqual(['Trips']);
    expect(unused([], 'Trips')).toEqual(['Trips']);
    expect(unused([], 'clie')).toEqual([]); // may become Work/Clients, which the list below the field offers
    expect(unused([], 'しご', { composing: true })).toEqual([]);
  });

  it('are taken as soon as a comma ends them, unless a label goes on like that', () => {
    expect(atComma([], 'Trip', known)).toEqual([[], 'Trip']);
    expect(atComma([], 'work,', known)).toEqual([['Work'], '']);
    expect(atComma(['a'], 'b, c, d', known)).toEqual([['a', 'b', 'c'], 'd']);
    expect(atComma([], 'Rome,', known)).toEqual([[], 'Rome,']);
    expect(atComma([], 'Rome, It', known)).toEqual([[], 'Rome, It']);
    expect(atComma([], 'Rome, Pa', known)).toEqual([['Rome'], 'Pa']);
  });
});
