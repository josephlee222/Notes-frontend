import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { canOpen } from '../../markdown/addresses';

// While editing, a click on a link places the caret (so links can be edited) and shows the bubble with Open
// (pages/note/LinkBubble.jsx); Ctrl/⌘+click opens it, as in other editors. Read-only notes open links on a plain click
// (the browser does that itself).
export const LinkClicks = Extension.create({
  name: 'linkClicks',
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('linkClicks'),
      props: {
        handleClick(view, _pos, e) {
          if (!view.editable || e.button !== 0 || !(e.ctrlKey || e.metaKey)) return false;
          const a = e.target?.closest?.('a[href]');
          if (!a || !view.dom.contains(a)) return false;
          const href = a.getAttribute('href');
          if (!canOpen(href)) return false;
          window.open(href, '_blank', 'noopener,noreferrer');
          return true;
        },
      },
    }),
  ],
});
