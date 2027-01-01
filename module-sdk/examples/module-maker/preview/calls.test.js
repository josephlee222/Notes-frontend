import { expect, it } from 'vitest';
import { callLine } from './calls.js';

const no = (code, more) => ({ message: 'No', data: { code, ...more } });

it('says what is new in the data that was kept', () => {
  const value = { glasses: 7, goal: 8, $day: '2026-12-30' };
  expect(callLine({ method: 'storage.set', params: { key: '$data', value } }, { glasses: 6, goal: 8, $day: 'x' })).toEqual({ level: 'call', text: 'Saved: glasses = 7' });
  expect(callLine({ method: 'storage.set', params: { key: '$data', value } }, undefined).text).toBe('Saved: glasses = 7 · goal = 8');
  expect(callLine({ method: 'storage.set', params: { key: '$data', value } }, value)).toBe(null);
  expect(callLine({ method: 'storage.set', params: { key: 'mine', value: [1, 2] } }).text).toBe("storage.set('mine', [1, 2]");
});
it('leaves out what the two only say to each other', () => {
  for (const method of ['host.hello', 'bar.set', 'ui.resize', 'storage.get', 'ui.close']) expect(callLine({ method, params: {} })).toBe(null);
});
it('shows the other calls as they were made', () => {
  expect(callLine({ method: 'notes.create', params: { title: 'Water' } }).text).toBe("notes.create { title: 'Water' }");
  expect(callLine({ method: 'notes.update', params: { id: 'a', title: 'x', updated_at: 'then' } }).text).toBe("notes.update a { title: 'x' }");
  expect(callLine({ method: 'ui.toast', params: undefined }).text).toBe('ui.toast');
});
it('says why something is not allowed, and how it would be', () => {
  const row = callLine({ method: 'notes.create', error: no('consent_needed', { permission: 'notes.write' }) });
  expect(row.level).toBe('warn');
  expect(row.text).toMatch(/notes\.create.*notes\.write.*Details/);
  expect(callLine({ method: 'ui.openNote', error: no('no_click') }).text).toMatch(/right after a press/);
  expect(callLine({ method: 'storage.set', error: no('conflict') })).toBe(null);
  expect(callLine({ method: 'notes.get', error: no('not_found') })).toEqual({ level: 'warn', text: 'notes.get: No' });
});
