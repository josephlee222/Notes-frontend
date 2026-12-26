import { NodeViewWrapper } from '@tiptap/react';
import Picture from '../../components/Picture';
import Attachment from '../../components/Attachment';
import { imageSize, isOwnUpload, sized } from '../../media';
import { useNoteView } from './context';
import { useContentModules } from '../../modules/content';
import { t } from '../../i18n';

const AUDIO_RE = /\.(webm|ogg|oga|mp3|m4a|wav|aac|opus)(\?|#|$)/i;
const WIDTH = 960;

// ![alt](url): a picture that holds its space while loading, as in the reading view; voice notes
// (![🎤 name](url.webm)) get their player.
export function ImageView({ node, selected }) {
  const { imageSizes } = useNoteView();
  const { media } = useContentModules();
  const { src, alt } = node.attrs;
  if (AUDIO_RE.test(src || '')) {
    const label = (alt || t('Voice note')).replace(/^🎤\s*/, '🎤 ');
    if (!media) return <PlainLink href={src} selected={selected} label={label} />;
    return (
      <NodeViewWrapper as="span" className={`voice-note${selected ? ' is-selected' : ''}`} data-drag-handle="">
        <span className="voice-label">{label}</span>
        <audio src={src} controls preload="metadata" />
      </NodeViewWrapper>
    );
  }
  return (
    <NodeViewWrapper as="span" className={`pic-node${selected ? ' is-selected' : ''}`} data-drag-handle="">
      <Picture key={src} src={sized(src, WIDTH)} original={src} alt={alt || ''} size={imageSize(src, imageSizes)} maxWidth={isOwnUpload(src) ? WIDTH : Infinity} draggable={false} />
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
export function AttachmentView({ node, selected }) {
  const { attachments } = useContentModules();
  if (!attachments) return <PlainLink href={node.attrs.href} selected={selected} label={`📎 ${node.attrs.name}`} />;
  return (
    <NodeViewWrapper as="span" className={`attachment-node${selected ? ' is-selected' : ''}`} data-own-events="">
      <Attachment href={node.attrs.href} title={node.attrs.title}>{`📎 ${node.attrs.name}`}</Attachment>
    </NodeViewWrapper>
  );
}
