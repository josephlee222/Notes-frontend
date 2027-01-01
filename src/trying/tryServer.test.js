import { afterEach, expect, it, vi } from 'vitest';
import { tryServer } from './tryServer';

afterEach(() => vi.unstubAllGlobals());
const server = (more) => tryServer({ consent: vi.fn(), openNote: vi.fn(), navigate: vi.fn(), ...more });

it('answers a call as the app does, from made-up notes', async () => {
  const { call, getNote, watch } = server();
  const heard = vi.fn();
  watch(heard);
  const { result } = await call('water', 'notes.create', { title: 'Tea', content: 'Green' });
  expect(await getNote(result.note.id)).toMatchObject({ title: 'Tea', content: 'Green' });
  await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1));
  await expect(call('water', 'notes.get', { id: 'nobody' })).rejects.toMatchObject({ code: 'http_404' });
});
it('keeps nothing for the next time', async () => {
  const first = server();
  await first.call('water', 'storage.set', { key: 'data', value: 8 });
  expect((await first.call('water', 'storage.get', { key: 'data' })).result.value).toBe(8);
  expect((await server().call('water', 'storage.get', { key: 'data' })).result.value).toBe(null);
});
it('says where the module sends people, and whether that note is there', () => {
  const openNote = vi.fn();
  const { notes, ...its } = server({ openNote });
  its.openNote(notes.data.notes[0].id);
  its.openNote('one of the real ones');
  expect(openNote.mock.calls).toEqual([[notes.data.notes[0].id], [null]]);
});
it('makes a picture so small that its address can be all of it', async () => {
  const drawImage = vi.fn();
  vi.stubGlobal('createImageBitmap', async (file) => (file.type === 'image/png' ? { width: 1920, height: 1080, close() {} } : Promise.reject(new Error('no'))));
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ drawImage }), toDataURL: () => 'data:image/webp;base64,AA' }) });
  const { upload } = server();
  const { result } = await upload('water', new File(['1234'], 'a.png', { type: 'image/png' }));
  expect(result).toMatchObject({ url: 'data:image/webp;base64,AA', width: 1920, height: 1080, size: 4, mime_type: 'image/png' });
  expect(drawImage.mock.calls[0].slice(1)).toEqual([0, 0, 480, 270]);
  await expect(upload('water', new File(['x'], 'a.txt', { type: 'text/plain' }))).rejects.toMatchObject({ code: 'not_a_picture' });
});
it('speaks the language of the person in its notes, but for the labels', async () => {
  vi.stubGlobal('localStorage', { getItem: () => 'ja', setItem() {}, removeItem() {} });
  vi.stubGlobal('document', { documentElement: {} });
  const { startLanguage } = await import('../i18n');
  const first = server().notes.data.notes;
  await startLanguage();
  const { notes } = server().notes.data;
  const words = notes.map(({ title, content }) => `${title} ${content.replace(/\(data:.*?\)/, '')}`);
  expect(words.filter((text) => /[a-z]{3}/i.test(text))).toEqual([]);
  expect(notes.map((n) => [n.id, n.tags])).toEqual(first.map((n) => [n.id, n.tags]));
});
