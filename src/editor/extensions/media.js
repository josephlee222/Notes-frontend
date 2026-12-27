import Image from '@tiptap/extension-image';
import { Node, mergeAttributes } from '@tiptap/core';

// Notes can come from other people, and so can what is pasted: only web and same-site addresses become pictures and
// file cards.
export const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i;

// Pictures, voice notes (![🎤 name](url)) and file attachments ([📎 name](url "attachment 1.2 MB")).
// Pictures sit inline, as in Markdown; the note's own layout puts one per line.
const Picture = Image.extend({
  parseHTML: () => [{ tag: 'img[src]', getAttrs: (el) => SAFE_URL.test(el.getAttribute('src')) && null }],
});

const Attachment = Node.create({
  name: 'attachment',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ href: { default: '' }, name: { default: '' }, title: { default: null } }),
  // (`priority`: before the rule for links, or a card that is cut and pasted comes back as one.)
  parseHTML: () => [{ tag: 'a[data-attachment]', priority: 60, getAttrs: (el) => SAFE_URL.test(el.getAttribute('href') || '') && ({ href: el.getAttribute('href'), name: el.textContent.replace(/^📎\s*/, ''), title: el.getAttribute('title') }) }],
  renderHTML: ({ node, HTMLAttributes }) => [
    'a',
    mergeAttributes(HTMLAttributes, { 'data-attachment': '', class: 'md-attachment', href: node.attrs.href, title: node.attrs.title, target: '_blank', rel: 'noopener' }),
    `📎 ${node.attrs.name}`,
  ],
  renderText: ({ node }) => `📎 ${node.attrs.name}`,
});

const isAttachmentLink = (node) => {
  if (!SAFE_URL.test(node.url || '')) return false;
  const only = node.children.length === 1 && node.children[0].type === 'text' ? node.children[0].value : null;
  return only != null && /^📎/.test(only) && (!node.title || /^attachment\b/.test(node.title));
};

export default {
  name: 'media',
  extensions: [Picture.configure({ inline: true, allowBase64: false }), Attachment],
  inline: {
    image: (node, _ctx, marks) => (!SAFE_URL.test(node.url || '') ? undefined : [{ type: 'image', attrs: { src: node.url, alt: node.alt ?? null, title: node.title ?? null }, marks }]),
    link(node, _ctx, marks) {
      if (!isAttachmentLink(node)) return undefined;
      return [{ type: 'attachment', attrs: { href: node.url, name: node.children[0].value.replace(/^📎 ?/, ''), title: node.title ?? null }, marks }];
    },
  },
  toMdast: {
    image: (node) => ({ type: 'image', url: node.attrs.src || '', alt: (node.attrs.alt || '').replace(/\s*\n\s*/g, ' '), title: node.attrs.title || null }),
    attachment: (node) => ({
      type: 'link',
      url: node.attrs.href,
      title: node.attrs.title || null,
      children: [{ type: 'text', value: `📎 ${node.attrs.name}` }],
    }),
  },
};
