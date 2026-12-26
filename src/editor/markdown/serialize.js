import { toMarkdown } from 'mdast-util-to-markdown';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { mathToMarkdown } from 'mdast-util-math';
import { addressesIn, addressIn } from '../../markdown/addresses';
import { escapeText, Line } from './escape';
import { firstChar, lastChar, nest, tidy, without } from './marks';
import { mdast } from './parse';
import { plainText } from './plainText';

// Editor document -> Markdown, for blocks that were edited. Written in the notes' usual style: "-"
// bullets, **bold**, _italic_, ``` fences, "---" rules and plain newlines for line breaks. What Markdown has no way to
// say is left out (spaces at the end of a line) or said as closely as it can be (see marks.js): never codes like &#x20;.
export const STYLE = {
  bullet: '-',
  bulletOrdered: '.',
  strong: '*',
  fence: '`',
  fences: true,
  rule: '-',
  listItemIndent: 'one',
  incrementListMarker: true,
  tightDefinitions: true,
};

// A mark around its text. (The library's own handlers would write letters next to it as codes.)
const wrap = (construct, sign) => {
  const write = (node, _parent, state, info) => {
    const exit = state.enter(construct);
    const around = sign(node);
    const text = state.containerPhrasing(node, { ...info, before: around, after: around });
    exit();
    return text && around + text + around;
  };
  return Object.assign(write, { peek: (node) => sign(node)[0] });
};
const GFM = gfmToMarkdown({ tablePipeAlign: false });
const { paragraph } = GFM.extensions.find((e) => e.handlers?.paragraph).handlers;
const HANDLERS = {
  // (The library writes the box of an empty checklist item with spaces after it.)
  paragraph: (node, ...rest) => (node.children.length ? paragraph(node, ...rest) : paragraph(node, ...rest).trimEnd()),
  strong: wrap('strong', () => '**'),
  emphasis: wrap('emphasis', (node) => node.sign || '*'),
  delete: wrap('strikethrough', () => '~~'),
  text(node, parent, state, { before, after }) {
    const { stack } = state;
    if (stack.includes('autolink')) return node.value;
    return escapeText(node.value, parent.box && parent.children[0] === node ? '' : before, after, {
      ...node,
      label: stack.includes('label'),
      cell: stack.includes('tableCell'),
      heading: stack.includes('headingAtx'),
      item: stack.includes('listItem'),
    });
  },
};

// What a line shows, to compare: its text, and the marks each part has.
function shown(nodes, marks = [], out = []) {
  for (const n of nodes) {
    if (n.children) shown(n.children, n.type === 'link' ? marks : [...new Set([...marks, n.type])].sort(), out);
    else if (!/^(?:text|inlineCode|inlineMath)$/.test(n.type)) continue;
    else if (out.length && out.at(-1).marks === `${marks}`) out.at(-1).text += n.value;
    else out.push({ marks: `${marks}`, text: n.value });
  }
  return JSON.stringify(out);
}

// Whether a list starts with a sign that has nothing after it on its line, also one in a quote. (An empty box is something.)
const startsEmpty = ({ type, children: [first] = [] }) => {
  if (type === 'blockquote') return !!first && startsEmpty(first);
  return type === 'list' && first.checked === null && !first.children[0]?.children?.length;
};

// The characters something that isn't text starts and ends with in Markdown.
const EDGES = { inlineCode: ['`', '`'], inlineMath: ['$', '$'], image: ['!', ')'], link: ['[', ')'] };
const edges = (node) => EDGES[node.type] || [firstChar(node.value || ' '), lastChar(node.value || ' ')];

// In a list item, a table right below a list or a quote would be read as more text of the last line there. (1: an empty
// line between them; without an answer the library's own rules say.)
const beforeTable = (above, below) => (below.type === 'table' && /^(?:list|blockquote)$/.test(above.type) ? 1 : undefined);

export function makeSerializer(features) {
  const nodeMap = {};
  const markMap = {};
  const handlers = { ...HANDLERS };
  for (const f of features) {
    for (const [k, fn] of Object.entries(f.toMdast || {})) nodeMap[k] ||= fn;
    for (const [k, fn] of Object.entries(f.markToMdast || {})) markMap[k] ||= fn;
    Object.assign(handlers, f.handlers || {});
  }
  // How many blank lines go between two parts of an item or a quote.
  const join = [
    beforeTable,
    (above, below) => {
      if (above.type !== 'paragraph') return undefined;
      if (!above.children.length && !above.box) return 0; // what an item with an empty line of its own holds is right under its sign
      // A sign alone under a line of text is no list item: "a" over "-" is a heading.
      return startsEmpty(below) ? 1 : undefined;
    },
  ];
  const options = { ...STYLE, handlers, join, extensions: [GFM, mathToMarkdown()] };
  let refs = false; // whether [something] in a text could be a link to an address written elsewhere in the note

  const toMd = (node) => {
    const fn = nodeMap[node.type.name];
    if (fn) return fn(node, ctx);
    // No Markdown for this one: its text goes in, so what was typed is saved whatever it is in.
    const text = { type: 'text', value: plainText(node) };
    return node.isInline ? text : { type: 'paragraph', children: [text] };
  };

  // What is in a line, as pieces with their marks (see marks.js).
  const atom = (node, marks) => (node.type === 'break' ? { node, marks, br: true } : { node, marks, first: edges(node)[0], last: edges(node)[1] });
  function pieces(parent) {
    const out = [];
    parent.forEach((child) => {
      const marks = child.marks.filter((m) => markMap[m.type.name]);
      if (!child.isText) out.push(...[].concat(toMd(child)).map((node) => (node.type === 'text' ? { text: node.value, marks } : atom(node, marks))));
      else if (child.marks.some((m) => m.type.name === 'code')) out.push(atom({ type: 'inlineCode', value: child.text }, marks));
      else child.text.split(/\r?\n/).forEach((text, i) => out.push(...(i ? [atom({ type: 'break' }, marks)] : []), ...(text ? [{ text, marks }] : [])));
    });
    return out;
  }

  // An address typed as text is one to every reader: written as a link (<https://...>), it ends where it should.
  function withAddresses(piece, link) {
    if (!link || piece.text === undefined || piece.marks.some((m) => m.type === link)) return [piece];
    const out = [];
    let done = 0;
    for (const { start, end, href } of addressesIn(piece.text)) {
      const text = piece.text.slice(start, end);
      if (!/^(?:http|www)/i.test(text)) continue;
      if (start > done) out.push({ ...piece, text: piece.text.slice(done, start) });
      out.push({ text, marks: [...piece.marks, link.create({ href })] });
      done = end;
    }
    if (!done) return [piece];
    return done < piece.text.length ? [...out, { ...piece, text: piece.text.slice(done) }] : out;
  }

  // Inline content -> phrasing nodes.
  function inline(parent) {
    const list = tidy(pieces(parent).flatMap((p) => withAddresses(p, parent.type.schema.marks.link)));
    const nodes = phrasing(list);
    const italic = (p) => p.marks.find((m) => m.type.name === 'italic');
    if (!list.some(italic) || !list.some((p) => p.marks.some((m) => m.type.name === 'bold'))) return nodes;
    // Bold right next to italics is *** or **** at times, which not every reader can tell apart. Better without the italics.
    const reads = (nodes) => {
      const md = toMarkdown({ type: 'paragraph', children: nodes }, options);
      return !md.includes('***') || shown(nodes) === shown(mdast(md).children[0].children || []);
    };
    if (reads(nodes)) return nodes;
    const less = list.map((p) => (italic(p) && p.marks.some((m) => m.type.name === 'bold') ? without(p, italic(p)) : p));
    const some = phrasing(less);
    return reads(some) ? some : phrasing(list.map((p) => (italic(p) ? without(p, italic(p)) : p)));
  }
  function phrasing(list) {
    const top = nest(list);
    const line = new Line(top, refs);
    const tree = (nodes) => {
      const out = [];
      for (const n of nodes) {
        const last = out.at(-1);
        if (n.children) out.push(markNode(n, tree(n.children)));
        else if (n.text === undefined) {
          // (Code next to code is one: `a``b` would be read as something else.)
          if (n.node.type === 'inlineCode' && last?.type === 'inlineCode') out[out.length - 1] = { ...last, value: last.value + n.node.value };
          else if (n.node.type === 'inlineMath' && last?.type === 'inlineMath') out.push({ type: 'text', value: ' ' }, n.node); // $a$$b$ is one, too
          else out.push(n.node);
        } else if (last?.line && last.at + last.value.length === n.at) last.value += n.text;
        else out.push({ type: 'text', value: n.text, line, at: n.at });
      }
      return out;
    };
    return tree(top);
  }
  function markNode({ mark, sign }, children) {
    const node = markMap[mark.type.name](mark, children);
    node.sign = sign;
    // <https://例え.jp/a次> would end at 次 (see addresses.js): with its address apart it doesn't.
    if (node.type === 'link' && children.length === 1 && children[0].value === node.url && addressIn(node.url) !== node.url) node.children = [...children, { type: 'text', value: '' }];
    return node;
  }

  const ctx = {
    inline,
    blocks(parent) {
      const out = parent.content.content.flatMap((c) => toMd(c));
      // (After a checkbox no text can start a list or a heading.)
      if (parent.type.name === 'taskItem' && out[0]) out[0].box = true;
      return out;
    },
  };

  // One top-level block -> its Markdown, without the trailing newline. `links`: the note has addresses with names
  // ([name]: https://...) somewhere, which make a link of any [name].
  return function serializeBlock(node, links = false) {
    refs = links;
    const md = toMarkdown({ type: 'root', children: [].concat(toMd(node)) }, options);
    return md.replace(/\n+$/, '');
  };
}
