import { ReactNodeViewRenderer } from '@tiptap/react';
import { ImageView, AttachmentView } from './media';
import { WikiLinkView } from './noteLinks';
import { DueDateView } from './dueDates';
import { MathInlineView, MathBlockView } from './math';
import { CodeBlockView } from './code';
import { RawBlockView } from './raw';
import { stopEvent } from './context';
import { guarded } from './guarded';

// How nodes are drawn in the editor, by node name. The schema and the Markdown mapping live in
// ../extensions; this only adds the React view, so the bridge (and its tests) never load React.
export const VIEWS = {
  image: ImageView,
  attachment: AttachmentView,
  wikiLink: WikiLinkView,
  dueDate: DueDateView,
  mathInline: MathInlineView,
  mathBlock: MathBlockView,
  codeBlock: CodeBlockView,
  rawBlock: RawBlockView,
};

// TipTap extensions with their views attached.
export function withViews(extensions, views = VIEWS) {
  return extensions.map((ext) => {
    const View = views[ext.name];
    if (!View) return ext;
    const inline = ext.config.inline === true || (ext.name === 'image' && ext.options?.inline);
    return ext.extend({
      addNodeView: () => ReactNodeViewRenderer(guarded(View, inline), { as: inline ? 'span' : 'div', stopEvent }),
    });
  });
}
