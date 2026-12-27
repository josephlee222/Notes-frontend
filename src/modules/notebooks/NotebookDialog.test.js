import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('../../components/shell', () => ({ useShell: () => ({ toast() {} }) }));
vi.mock('../../AuthContext', () => ({ useAuth: () => ({ user: { username: 'ana' } }) }));
vi.mock('../../api', () => ({ Api: {} }));
vi.mock('../../hooks', () => ({ useOnline: () => true }));
vi.mock('../../notes', () => ({ labelKey: (label) => label.toLowerCase() }));
vi.stubGlobal('location', { origin: 'https://notes.test' });
const { default: NotebookDialog } = await import('./NotebookDialog');

// In Settings › Public notebooks it is there before a notebook is chosen: without this the whole page couldn't be shown.
it('can wait for a notebook, closed and without a label', () => {
  expect(() => renderToStaticMarkup(createElement(NotebookDialog, { open: false, notebook: null, onClose() {} }))).not.toThrow();
});
