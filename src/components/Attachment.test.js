import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { API_BASE } from '../config';
import Attachment from './Attachment';

const { read } = vi.hoisted(() => ({ read: [] }));
vi.mock('./pdf/pdfDoc', () => ({ usePdf: (url) => (read.push(url), {}) }));

test('a PDF in a note is not read before its card comes near the screen', () => {
  const card = renderToStaticMarkup(createElement(Attachment, { href: `${API_BASE}/uploads/0a1b2c3d-0000-4000-8000-000000000000.pdf`, title: 'attachment 2 MB' }, '📎 a.pdf'));
  expect(card).toContain('PDF · 2 MB');
  expect(read).toEqual([]);
});
