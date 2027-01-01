import { describe, expect, it, vi } from 'vitest';
import { api } from '../api';
import { AdminGallery, galleryPath, hasGallery } from './galleryAdmin';

vi.mock('../api', () => ({ api: vi.fn() }));

describe('what people share in modules, for admins', () => {
  it('asks for one of the three lists, a page at a time', () => {
    AdminGallery.list({ which: 'reported', page: 2 });
    AdminGallery.list({ which: 'hidden', q: ' 単語 帳 ' });
    AdminGallery.list({ perPage: 1 });
    expect(api.mock.calls.map(([path]) => decodeURIComponent(path.split('?')[1]))).toEqual(['reported=1&hidden=0&page=2&per_page=30', 'hidden=1&q=単語+帳&page=1&per_page=30', 'page=1&per_page=1']);
  });
  it('is there when a module has a gallery, which may also be optional', () => {
    expect([undefined, { permissions: ['storage'] }, { permissions: ['gallery'], optional: [] }, { permissions: [], optional: ['gallery'] }].map(hasGallery)).toEqual([false, false, true, true]);
  });
  it('leads to the thing in its module', () => expect(galleryPath('cards', 'a-1')).toBe('/m/cards?gallery=a-1'));
});
