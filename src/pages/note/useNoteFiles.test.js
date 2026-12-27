// Where a file that has been sent goes in the open note.
import { expect, it, vi } from 'vitest';

// The hook without a page.
const ref = (current) => ({ current });
vi.mock('react', () => ({ useEffect: (fn) => void fn(), useLayoutEffect: (fn) => void fn(), useRef: (current) => ({ current }) }));
vi.mock('../../modules/state', () => ({ moduleManifest: () => null }));
vi.mock('../../modules/content', () => ({ allowedUploads: (files) => ({ ok: files, off: [] }) }));
let put;
vi.mock('../../uploads/queue', () => ({ addUploads: () => {}, registerInserter: (_id, fn) => void (put = fn) }));
const { useNoteFiles: run } = await import('./useNoteFiles');

const url = 'https://api.test/uploads/1.zip';
const file = `[📎 List.zip](${url})`;
function open(content, { list = null } = {}) {
  const latest = ref({ loaded: true, content, typedAt: 0 });
  const said = [];
  const to = (name) => (next) => {
    said.push(name);
    Object.assign(latest.current, typeof next === 'string' ? { content: content + next } : next);
  };
  run({ id: 'a', ready: true, doc: { latest, change: to('change'), put: to('put'), flush: async () => {} }, insert: to('insert'), richEd: () => null, textRef: ref(null), listRef: ref(list), selRef: ref([3, 3]), contentOn: {}, toast: () => {} });
  return { said, text: () => latest.current.content };
}

it.each([[false], [true]])('goes below a checklist, by the way that keeps the caret of who writes in it (late: %s)', async (late) => {
  const note = open('- [ ] milk\n- [x] tea', { list: {} });
  await put(file, url, late);
  expect(note.said).toEqual(['put']);
  expect(note.text()).toBe(`- [ ] milk\n- [x] tea\n\n${file}\n`);
});

it('goes in at the caret of a text and takes the person there, but not out of the title they are writing', async () => {
  const note = open('One\n');
  globalThis.document = { activeElement: null };
  await put(file, url, false);
  expect(note.said).toEqual(['insert']);
  const other = open('One\n');
  globalThis.document = { activeElement: { matches: (fields) => fields.startsWith('textarea') } };
  await put(file, url, false);
  expect(other.said).toEqual(['change']);
  expect(other.text()).toBe(`One\n${file}\n\n`);
});
