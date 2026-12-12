import Image from '@tiptap/extension-image';
import { Node, mergeAttributes } from '@tiptap/core';

// Pictures, voice notes (![🎤 name](url)) and file attachments ([📎 name](url "attachment 1.2 MB")).
// Pictures sit inline, as in Markdown; the note's own layout puts one per line.
const Attachment = Node.create({
  name: 'attachment',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes: () => ({ href: { default: '' }, name: { default: '' }, title: { default: null } }),
  parseHTML: () => [{ tag: 'a[data-attachment]', getAttrs: (el) => ({ href: el.getAttribute('href'), name: el.textContent.replace(/^📎\s*/, ''), title: el.getAttribute('title') }) }],
  renderHTML: ({ node, HTMLAttributes }) => [
    'a',
    mergeAttributes(HTMLAttributes, { 'data-attachment': '', class: 'md-attachment', href: node.attrs.href, title: node.attrs.title, target: '_blank', rel: 'noopener' }),
    `📎 ${node.attrs.name}`,
  ],
  renderText: ({ node }) => `📎 ${node.attrs.name}`,
});

// Notes can come from other people: only web and same-site addresses become pictures and file cards.
const SAFE_URL = /^(https?:\/\/|\/(?!\/))/i;

const isAttachmentLink = (node) => {
  if (!SAFE_URL.test(node.url || '')) return false;
  const only = node.children.length === 1 && node.children[0].type === 'text' ? node.children[0].value : null;
  return only != null && /^📎/.test(only) && (!node.title || /^attachment\b/.test(node.title));
};

export default {
  name: 'media',
  extensions: [Image.configure({ inline: true, allowBase64: false }), Attachment],
  inline: {
    image: (node, _ctx, marks) => (!SAFE_URL.test(node.url || '') ? undefined : [{ type: 'image', attrs: { src: node.url, alt: node.alt ?? null, title: node.title ?? null }, marks }]),
    link(node, _ctx, marks) {
      if (!isAttachmentLink(node)) return undefined;
      return [{ type: 'attachment', attrs: { href: node.url, name: node.children[0].value.replace(/^📎 ?/, ''), title: node.title ?? null }, marks }];
    },
  },
  toMdast: {
    image: (node) => ({ type: 'image', url: node.attrs.src || '', alt: node.attrs.alt || '', title: node.attrs.title || null }),
    attachment: (node) => ({
      type: 'link',
      url: node.attrs.href,
      title: node.attrs.title || null,
      children: [{ type: 'text', value: `📎 ${node.attrs.name}` }],
    }),
  },
};
