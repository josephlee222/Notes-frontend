import { Fragment } from 'react';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import { GFM } from '../markdown/gfm';
import { preprocessWiki } from '../markdown/text';
import { t } from '../i18n';

const INLINE = ['p', 'strong', 'em', 'del', 'code', 'a'];

// Anything Markdown (or GFM's bare links) could turn into formatting. Most task text has none of it and
// is shown as it is, skipping the parser: lists of tasks render many of these at once.
const MARKUP = /[*_~`[\]\\<>!&#]|https?:|www\.|@/i;

// A task is one line of words, whatever it starts with: "5. May", "# 12" or "> 3 kg" isn't a list, a heading or a quote.
const BLOCKS = ['blockQuote', 'codeFenced', 'codeIndented', 'definition', 'gfmFootnoteDefinition', 'headingAtx', 'htmlFlow', 'list', 'setextUnderline', 'table', 'thematicBreak'];
function wordsOnly() {
  const data = this.data();
  (data.micromarkExtensions ||= []).push({ disable: { null: BLOCKS } });
}
const PLUGINS = [...GFM, wordsOnly];

const keepPhones = (url) => (/^tel:/i.test(url) ? url : defaultUrlTransform(url));
const keepNotes = (url) => (url.startsWith('wiki:') ? url : keepPhones(url));

// One line of Markdown (bold, italics, strikethrough, code, links) without block layout, for task text. Links to notes
// are plain words, or open the note where onNote (which gets its title) is given.
export default function InlineMarkdown({ children, onNote }) {
  const text = String(children || '');
  if (!MARKUP.test(text)) return text;
  return (
    <ReactMarkdown
      remarkPlugins={PLUGINS}
      allowedElements={INLINE}
      unwrapDisallowed
      skipHtml
      urlTransform={onNote ? keepNotes : keepPhones}
      components={{
        p: Fragment,
        code: ({ children: c }) => (
          <code style={{ fontSize: '0.9em', padding: '1px 4px', borderRadius: 4, background: 'rgba(128,128,128,.18)' }}>{c}</code>
        ),
        a: ({ href, children: c }) =>
          onNote && href?.startsWith('wiki:') ? (
            <NoteLink to={href.slice(5)} onOpen={onNote}>
              {c}
            </NoteLink>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={LINK}>
              {c}
            </a>
          ),
      }}
    >
      {onNote ? preprocessWiki(text) : text.replace(/\[\[(?!\[)([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g, (_, title, a) => a || title)}
    </ReactMarkdown>
  );
}

const LINK = { color: 'inherit', textDecorationColor: 'currentColor' };

function NoteLink({ to, onOpen, children }) {
  let title = to;
  try {
    title = decodeURIComponent(to);
  } catch {
    /* typed by hand */
  }
  const open = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onOpen(title);
  };
  return (
    <a href="#" title={t('Open “{title}”', { title })} onClick={open} style={LINK}>
      {children}
    </a>
  );
}
