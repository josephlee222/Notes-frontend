// @vitest-environment jsdom
// Questions in a window of the module's own.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: { cover: () => () => {} }, ui: {} }));
const { choose } = await import('./messages.js');

const buttons = () => [...document.querySelectorAll('dialog .picks button')];
const press = (key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
beforeEach(() => {
  document.body.replaceChildren();
  // (jsdom has no windows of its own, and nothing that scrolls.)
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  Element.prototype.scrollIntoView = () => {};
});

describe('choose', () => {
  it('gives the one that is pressed, as it was given', async () => {
    const books = [{ title: 'Momo' }, { title: 'Kitchen' }];
    const answer = choose('Which one?', books);
    expect(buttons().map((b) => b.textContent)).toEqual(['Momo', 'Kitchen']);
    buttons()[1].click();
    expect(await answer).toBe(books[1]);
  });
  it('goes through them with the arrow keys, round and round', () => {
    choose('Which size?', ['Small', 'Middle', 'Large']);
    buttons()[0].focus();
    const went = ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp'].map((key) => (press(key), document.activeElement.textContent));
    expect(went).toEqual(['Middle', 'Large', 'Small', 'Large']);
  });
  it('gives nothing when there is nothing to choose, or when it is dismissed', async () => {
    expect(await choose('Which one?', [])).toBe(null);
    const answer = choose('Which one?', ['Small']);
    [...document.querySelectorAll('dialog button')].at(-1).click();
    expect(await answer).toBe(null);
  });
});
