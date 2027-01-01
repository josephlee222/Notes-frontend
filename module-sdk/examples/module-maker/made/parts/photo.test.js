// @vitest-environment jsdom
// A photo: how one is added and taken away, what shows meanwhile, and where its small copies come from.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyOf } from './photo.js';
import { makeShow, part } from './testing.js';

const sdk = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock('notes-sdk', () => ({ notes: {}, context: () => ({}), connect: async () => ({}), block: {}, storage: {}, bar: {}, ui: {}, uploads: { add: (...given) => sdk.add(...given) } }));
let show;
beforeAll(async () => void (show = await makeShow()));
beforeEach(() => {
  sdk.add.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:picked');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => document.querySelector('.snack')?.remove());

const CAT = 'https://notes.example/api/uploads/cat';
const DOG = 'https://notes.example/api/uploads/dog';
const PICTURE = new File(['x'], 'dog.png', { type: 'image/png' });
const soon = () => new Promise((done) => setTimeout(done));
const setUp = async (cover = '', props = {}, around) => {
  const it = show({ data: { cover }, around, parts: [part('photo', 'one', { data: 'cover', label: 'Cover', ...props })] });
  const button = (name) => [...it.el.querySelectorAll('button')].find((b) => !b.closest('[hidden]') && (b.getAttribute('aria-label') || b.textContent) === name);
  const names = () => [...it.el.querySelectorAll('button')].filter((b) => !b.closest('[hidden]')).map((b) => b.getAttribute('aria-label') || b.textContent);
  const src = () => (it.el.querySelector('img').hidden ? null : it.el.querySelector('img').getAttribute('src'));
  const pick = (file = PICTURE) => {
    const [input] = it.el.querySelectorAll('input[type=file]');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
  };
  const drag = (type, files = [PICTURE]) => {
    const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer: { types: ['Files'], files } });
    it.el.querySelector('.photo-room').dispatchEvent(event);
    return event.defaultPrevented;
  };
  await soon();
  return { ...it, button, names, src, pick, drag };
};
/** An upload that ends when the test says so. */
const upload = () => {
  const end = {};
  sdk.add.mockImplementation(() => new Promise((done, fail) => Object.assign(end, { done, fail })));
  return end;
};

describe('a photo', () => {
  it('asks for a picture, and has the small copy of the one there is', async () => {
    expect((await setUp()).names()).toEqual(['Add a picture', 'Take a photo']);
    const { names, src, el } = await setUp(CAT);
    expect([names(), src(), el.querySelector('img').alt]).toEqual([['Change', 'Remove'], `${CAT}?w=960`, 'Cover']);
  });
  it('takes small copies of what the app keeps only', () => {
    expect([copyOf(CAT, 320), copyOf(CAT, 321), copyOf(`${CAT}?w=320`, 900), copyOf('data:image/png;base64,AA', 900), copyOf('blob:x', 900), copyOf('https://elsewhere.example/a.png', 900)]).toEqual([`${CAT}?w=320`, `${CAT}?w=960`, `${CAT}?w=320`, 'data:image/png;base64,AA', 'blob:x', 'https://elsewhere.example/a.png']);
  });
  it('shows what was picked at once, and keeps its address when it is there', async () => {
    const end = upload();
    const { pick, src, names, data, el, heard } = await setUp();
    pick();
    await soon();
    expect([src(), names(), data.cover, el.querySelector('[aria-busy]').getAttribute('aria-busy'), sdk.add.mock.calls]).toEqual(['blob:picked', [], '', 'true', [[PICTURE]]]);
    pick(); // (not a second one meanwhile)
    expect(sdk.add).toHaveBeenCalledTimes(1);
    end.done({ url: DOG });
    await soon();
    await soon();
    expect([src(), names(), data.cover, heard()]).toEqual([`${DOG}?w=960`, ['Change', 'Remove'], DOG, [DOG]]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:picked');
  });
  it('goes back to the one before when it fails, and says why', async () => {
    for (const [error, words] of [[new Error('x'), "Couldn't add this picture."], [Object.assign(new Error('x'), { code: 'quota_full' }), 'Your storage is full.']]) {
      const end = upload();
      const { pick, src, data, heard } = await setUp(CAT);
      pick();
      await soon();
      end.fail(error);
      await soon();
      await soon();
      expect([src(), data.cover, heard(), document.querySelector('.snack:last-child').textContent]).toEqual([`${CAT}?w=960`, CAT, [], words]);
      document.querySelectorAll('.snack').forEach((one) => one.remove());
    }
  });
  it('is taken away, and comes back with Undo', async () => {
    const { button, names, data, src, heard } = await setUp(CAT);
    button('Remove').focus();
    button('Remove').click();
    expect([data.cover, src(), names(), document.activeElement.textContent, document.querySelector('.snack span').textContent]).toEqual(['', null, ['Add a picture', 'Take a photo'], 'Add a picture', 'Picture removed']);
    document.querySelector('.snack button').click();
    await soon();
    expect([data.cover, src(), heard()]).toEqual([CAT, `${CAT}?w=960`, ['', CAT]]);
  });
  it('takes one that is dropped on it, or pasted', async () => {
    sdk.add.mockResolvedValue({ url: DOG });
    const { drag, el, data } = await setUp();
    expect([drag('dragover'), el.querySelector('.drop') != null, drag('drop'), el.querySelector('.drop')]).toEqual([true, true, true, null]);
    await soon();
    expect(data.cover).toBe(DOG);
    await soon();
    const paste = (files) => el.querySelector('.photo-room').dispatchEvent(Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { files } }));
    paste([new File(['x'], 'a.txt', { type: 'text/plain' })]);
    expect(sdk.add).toHaveBeenCalledTimes(1);
    paste([PICTURE]);
    expect(sdk.add).toHaveBeenCalledTimes(2);
  });
  it('can not be changed when it is locked, and does nothing on the canvas', async () => {
    const { world, update, names, drag } = await setUp(CAT);
    world.set.set('one', { disabled: true });
    update();
    expect([names(), drag('dragover')]).toEqual([[], false]);
    const canvas = await setUp('', {}, { design: true });
    canvas.pick();
    expect([canvas.names(), canvas.el.querySelectorAll('button:not([tabindex="-1"])').length, sdk.add.mock.calls.length]).toEqual([['Add a picture', 'Take a photo'], 0, 0]);
  });
  it('says that a picture is not there any more, and can still be changed', async () => {
    const { el, src, names, data, update } = await setUp(CAT);
    el.querySelector('img').dispatchEvent(new Event('error'));
    expect([src(), el.querySelector('.missing').hidden, names()]).toEqual([null, false, ['Change', 'Remove']]);
    data.cover = DOG;
    update();
    await soon();
    expect([src(), el.querySelector('.missing').hidden]).toEqual([`${DOG}?w=960`, true]);
  });
});
