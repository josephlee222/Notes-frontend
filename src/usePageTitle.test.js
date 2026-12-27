import { beforeEach, expect, test, vi } from 'vitest';
import { showTitle } from './usePageTitle';

beforeEach(() => vi.stubGlobal('document', { title: 'Cloud Notepad' }));

test('the tab is named after the page, and gets its own name back', () => {
  const leave = showTitle('Settings');
  expect(document.title).toBe('Settings - Cloud Notepad');
  leave();
  expect(document.title).toBe('Cloud Notepad');
});

test('the latest one shows, whichever goes first', () => {
  const list = showTitle('Work');
  const note = showTitle('Shopping');
  expect(document.title).toBe('Shopping - Cloud Notepad');
  list(); // the list goes while the note is open
  expect(document.title).toBe('Shopping - Cloud Notepad');
  const back = showTitle('Work');
  note();
  expect(document.title).toBe('Work - Cloud Notepad');
  back();
  expect(document.title).toBe('Cloud Notepad');
});
