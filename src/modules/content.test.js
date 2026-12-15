import { describe, expect, it, vi } from 'vitest';

vi.mock('../AuthContext', () => ({ useAuth: () => null })); // keeps the account store (IndexedDB) out of the test
import { allowedUploads, contentModules, uploadModule } from './content';

const f = (type) => ({ type });
const user = (off = []) => ({ modules: ['math', 'diagrams', 'attachments', 'media'].map((id) => ({ id, enabled: !off.includes(id) })) });

describe('content modules', () => {
  it('counts everything as on for an older server', () => {
    expect(contentModules(null)).toEqual({ math: true, diagrams: true, attachments: true, media: true });
    expect(contentModules({ modules: [] }).math).toBe(true);
    expect(contentModules(user(['math'])).math).toBe(false);
  });

  it('knows which module an upload belongs to', () => {
    expect(uploadModule(f('image/png'))).toBe(null);
    expect(uploadModule(f('audio/webm'))).toBe('media');
    expect(uploadModule(f('application/pdf'))).toBe('attachments');
    expect(uploadModule(f(''))).toBe('attachments');
  });

  it('keeps the files it can upload and names the modules that stopped the rest', () => {
    const files = [f('image/jpeg'), f('audio/ogg'), f('application/zip'), f('text/plain')];
    expect(allowedUploads(files, contentModules(user()))).toEqual({ ok: files, off: [] });
    const r = allowedUploads(files, contentModules(user(['attachments', 'media'])));
    expect(r.ok).toEqual([files[0]]);
    expect(r.off).toEqual(['media', 'attachments']);
  });
});
