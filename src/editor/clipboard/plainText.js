import { Fragment, Slice } from '@tiptap/pm/model';
import { plainText } from '../markdown/plainText';
import { t } from '../../i18n';

// The clipboard's plain text: what comes in from it, and what is given to other programs.

const MARKDOWN = /^(#{1,6} |\s*[-*+] |\s*\d+[.)] |> |```|\|.+\|\s*$)|\*\*[^*\n]+\*\*|\[\[[^\]\n]+\]\]|!?\[[^\]\n]*\]\([^)\n]+\)|📅\s*\d{4}-\d{2}-\d{2}|\$\$/m;
export const looksLikeMarkdown = (text) => MARKDOWN.test(text);

// Checklists as programs without Markdown write them ("☐ milk", "[x] eggs"), this one's own copies among them.
const TICK = /^([ \t]*)(?:([☐☑☒])[ \t]*|\[([ xX])\][ \t]+)(?=\S)(?!.*[☐☑☒])/gm;

/** Text from the clipboard: line ends as here, ticks as Markdown. */
export const readText = (text) => text.replace(/\r\n?/g, '\n').replace(TICK, (_, indent, box, tick) => `${indent}- [${(box ? box === '☐' : tick === ' ') ? ' ' : 'x'}] `);

/**
 * Plain text as it goes in: a line end is a line break, an empty line starts a new paragraph (each further one is an
 * empty paragraph). A heading is one line, so in there every line end starts one.
 */
export function textSlice(text, $at) {
  const { schema } = $at.doc.type;
  const { paragraph, hardBreak } = schema.nodes;
  const marks = $at.marks();
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  const out = [];
  let inside = null; // the paragraph the lines go to
  let gap = 0;
  const heading = $at.parent.type.name === 'heading';
  for (const line of lines) {
    if (!line.trim() && lines.length > 1) {
      if (++gap > 1 && out.length) out.push([]);
      inside = null;
      continue;
    }
    gap = 0;
    if (inside && !heading) inside.push(hardBreak.create(null, null, marks));
    else out.push((inside = []));
    if (line) inside.push(schema.text(line, marks));
  }
  return new Slice(Fragment.from(out.map((nodes) => paragraph.create(null, nodes))), 1, 1);
}

// ---- Copying

const isList = (node) => /List$/.test(node.type.name);

/**
 * What a selection is as plain text, for a chat, a mail or a terminal: no Markdown marks, but bullets, numbers and
 * ticks, one line per item; tables as Excel and Sheets take them, with tabs. Text from inside one paragraph or code
 * block comes bare. (The HTML next to it on the clipboard has everything; pasting into a note reads that.)
 */
export function copyText(slice, $from) {
  const { content, openStart, openEnd } = slice;
  if (content.firstChild?.type.name === 'tableRow') return content.content.map(rowText).join('\n'); // some cells
  let nodes = content;
  for (let open = Math.min(openStart, openEnd); open > 0 && nodes.childCount === 1 && !nodes.firstChild.isTextblock; open--) nodes = nodes.firstChild.content;
  const only = nodes.childCount === 1 && nodes.firstChild;
  if (only && only.isTextblock) return inlineText(only.content, true);
  if (nodes.firstChild?.isInline) return inlineText(nodes, true);
  // Lines of one table cell.
  if (nodes !== content && /cell/.test($from.node(-1)?.type.spec.tableRole)) return nodes.content.map((n) => blockText(n)).join('\n');
  return blocksText(content, openStart ? $from : null, 0);
}

// (`$from`, `depth`: the first node was cut out of the one there, so a numbered list goes on from the right number.)
function blocksText(content, $from, depth, between = '\n\n') {
  let out = '';
  content.forEach((node, _at, i) => {
    if (i) out += node.isTextblock && !node.content.size ? between[0] : between; // (an empty paragraph is one more empty line)
    out += blockText(node, i ? null : $from, depth + 1);
  });
  return out;
}

function blockText(node, $from = null, depth = 0) {
  const { name } = node.type;
  if (isList(node)) {
    const ordered = name === 'orderedList';
    const skipped = $from && $from.depth >= depth ? $from.index(depth) : 0;
    const items = [];
    node.forEach((item, _at, i) => {
      const box = item.type.name === 'taskItem' ? (item.attrs.checked ? '[x] ' : '[ ] ') : '';
      const mark = ordered ? `${(node.attrs.start ?? 1) + skipped + i}. ${box}` : box || '- ';
      items.push(mark + blocksText(item.content, i ? null : $from, depth + 1, '\n').replace(/\n(?=.)/g, `\n${' '.repeat(ordered ? mark.length - box.length : 2)}`));
    });
    return items.join('\n');
  }
  if (name === 'table') return node.content.content.map(rowText).join('\n');
  if (name === 'blockquote') return blocksText(node.content, $from, depth).replace(/^/gm, '> ').replace(/ $/gm, '');
  if (name === 'horizontalRule') return '---';
  if (name === 'mathBlock') return node.attrs.latex;
  if (node.type.spec.code) return node.textContent;
  if (node.isTextblock) return inlineText(node.content);
  return node.isLeaf ? plainText(node) : blocksText(node.content, null, 0);
}

const rowText = (row) => row.content.content.map((cell) => blocksText(cell.content, null, 0, ' ').replace(/\s+/g, ' ').trim()).join('\t');

const sameAddress = (text, href) => {
  const bare = (s) => s.trim().replace(/^(https?:\/\/|mailto:|tel:)/i, '').replace(/\/$/, '');
  return bare(text) === bare(href);
};
const hrefOf = (node) => node.marks.find((m) => m.type.name === 'link')?.attrs.href;

// (`all`: this is everything that is copied. Text from inside one link is just that text.)
function inlineText(content, all = false) {
  const nodes = content.content;
  let out = '';
  for (let i = 0; i < nodes.length; ) {
    const href = hrefOf(nodes[i]);
    let text = '';
    const first = i;
    do text += atomText(nodes[i++]);
    while (i < nodes.length && href && hrefOf(nodes[i]) === href);
    out += href && !sameAddress(text, href) && !(all && first === 0 && i === nodes.length) ? `${text} (${href})` : text;
  }
  return out;
}

function atomText(node) {
  const { name } = node.type;
  const a = node.attrs;
  if (node.isText) return node.text;
  if (name === 'wikiLink') return a.alias || a.target;
  if (name === 'mathInline') return a.latex;
  if (name === 'attachment') return `📎 ${a.name}`;
  if (name === 'image') return a.alt || t('Image');
  return plainText(node);
}
