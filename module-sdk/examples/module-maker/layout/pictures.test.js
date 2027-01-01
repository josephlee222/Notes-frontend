import { expect, test, vi } from 'vitest';

vi.mock('../state/store.js', () => ({ PICTURES_MOST: 200 * 1024 }));
const { pictureName, roomForPictures } = await import('./pictures.js');

test('the name of a picture', () => {
  expect(pictureName('My cat (2).PNG', 'image/webp')).toBe('my-cat-2.webp');
  expect(pictureName('ねこ.jpeg', 'image/jpeg')).toBe('picture.jpg');
  expect(pictureName('Café.jpeg', 'image/jpeg')).toBe('cafe.jpg');
  expect(pictureName('???', 'image/png')).toBe('picture.png');
  expect(pictureName('cat.webp', 'image/webp', ['cat.webp', 'cat-2.webp'])).toBe('cat-3.webp');
});
test('the room that is left', () => {
  expect(roomForPictures({ pictures: { a: 'x'.repeat(1024) } })).toBe(199 * 1024);
  expect(roomForPictures({ pictures: { a: 'x'.repeat(300 * 1024) } })).toBe(0);
});
