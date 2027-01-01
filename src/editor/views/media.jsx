import { useRef } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import Picture from '../../components/Picture';
import Attachment from '../../components/Attachment';
import FileButton from '../../components/FileButton';
import { useShell } from '../../components/shell';
import { imageSize, isOwnUpload, sized } from '../../media';
import { useNoteView } from './context';
import { useContentModules } from '../../modules/content';
import { t } from '../../i18n';
import { cutCard } from '../cutCard';

const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const WIDTH = 960;

// The part of a card's menu (FileMenu) that changes the note, where that can be done.
function useRemoving(editor, getPos) {
  const { readOnly, takeOut } = useNoteView();
  const cut = () => {
    editor.view.dispatch(cutCard(editor.state, getPos()));
    // Whoever has a keyboard goes on writing there; on a phone this would only bring the keyboard up.
    if (!matchMedia('(pointer: coarse)').matches) editor.view.focus();
  };
  return (name, more) => (readOnly || !takeOut ? {} : { ...more, onRemove: () => takeOut(name, cut) });
}

// ![alt](url): a picture that holds its space while loading, as in the reading view; voice notes
// (![🎤 name](url.webm)) get their player.
export function ImageView({ node, selected, editor, getPos }) {
  const { imageSizes, readOnly } = useNoteView();
  const { openPicture } = useShell();
  const box = useRef(null);
  const chosen = useRef(false);
  const removing = useRemoving(editor, getPos);
  const { media } = useContentModules();
  const { src, alt } = node.attrs;
  if (AUDIO_RE.test(src || '')) {
    const label = (alt || t('Voice note')).replace(/^🎤\s*/, '🎤 ');
    if (!media) return <PlainLink href={src} selected={selected} label={label} />;
    const name = label.replace('🎤 ', '');
    return (
      <NodeViewWrapper as="span" className={`voice-note${selected ? ' is-selected' : ''}`} data-drag-handle="">
        <span className="voice-top">
          <span className="voice-label">{label}</span>
          <FileButton file={{ name, href: src }} {...removing(name)} />
        </span>
        <audio src={src} controls preload="metadata" />
      </NodeViewWrapper>
    );
  }
  const name = alt || t('Image');
  const view = () => openPicture(box.current);
  // The first tap selects it, as it does a card; the next one (so also a double click) opens it. In a note that can only be
  // read, the first one does. (A press selects it already, so what was selected is looked at before.)
  const press = () => {
    chosen.current = readOnly || editor.state.selection.node === node;
    openPicture();
  };
  const click = (e) => {
    // A picture can be a link. Then the browser follows that in a note that can only be read, and Ctrl+click opens it in
    // others (plugins/links.js; Firefox would open it once more): only that.
    if (e.target.closest('a[href]') && (readOnly || e.ctrlKey || e.metaKey)) return void (readOnly || e.preventDefault());
    if (!chosen.current) return;
    // Whoever has a keyboard may go on writing after a look at it: not in its place.
    if (!readOnly && matchMedia('(pointer: fine)').matches) editor.commands.setTextSelection(getPos() + 1);
    view();
  };
  return (
    <NodeViewWrapper as="span" ref={box} className={`pic-node${selected ? ' is-selected' : ''}`} data-drag-handle="" onPointerDown={press} onClick={click}>
      <Picture key={src} src={sized(src, WIDTH)} original={src} alt={alt || ''} size={imageSize(src, imageSizes)} maxWidth={isOwnUpload(src) ? WIDTH : Infinity} draggable={false} />
      <FileButton className="pic-menu" file={{ name, href: src }} onView={view} {...removing(name)} />
    </NodeViewWrapper>
  );
}

// A recording or file whose module is off: a plain link to it, kept in the note as it is.
function PlainLink({ href, label, selected }) {
  return (
    <NodeViewWrapper as="span" className={`plain-file-node${selected ? ' is-selected' : ''}`} data-own-events="">
      <a href={href} target="_blank" rel="noopener noreferrer">{label}</a>
    </NodeViewWrapper>
  );
}

// [📎 name](url "attachment 1.2 MB"): the file card, with the PDF viewer on tap.
export function AttachmentView({ node, selected, editor, getPos, updateAttributes }) {
  const { attachments } = useContentModules();
  const removing = useRemoving(editor, getPos);
  if (!attachments) return <PlainLink href={node.attrs.href} selected={selected} label={`📎 ${node.attrs.name}`} />;
  return (
    <NodeViewWrapper as="span" className={`attachment-node${selected ? ' is-selected' : ''}`} data-own-events="">
      <Attachment href={node.attrs.href} title={node.attrs.title} {...removing(node.attrs.name, { onRename: (name) => updateAttributes({ name }) })}>{`📎 ${node.attrs.name}`}</Attachment>
    </NodeViewWrapper>
  );
}
