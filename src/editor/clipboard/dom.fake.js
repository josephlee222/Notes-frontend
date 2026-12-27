// For tests: as much of a browser's DOM as reading pasted HTML takes (html.js, takesFiles.js and ProseMirror's reader),
// on the parser that comes with the Markdown packages. Selectors: tag, .class, [attr], [attr="x"], [attr*="x"],
// [attr^="x"], :not([…]), a > b, and lists of those.
import { parse, serialize } from 'parse5';

const dashed = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
function styleOf(text) {
  const map = new Map();
  for (const part of text.split(';')) {
    const [k, ...v] = part.split(':');
    if (v.length) map.set(k.trim().toLowerCase(), v.join(':').trim().replace(/^bold$/, 'bold'));
  }
  const get = (k) => map.get(k) ?? (k === 'text-decoration-line' ? map.get('text-decoration') : undefined) ?? '';
  return new Proxy({}, { get: (_, k) => (k === 'length' ? map.size : k === 'getPropertyValue' ? get : typeof k === 'string' ? get(dashed(k)) : undefined) });
}

const PART = /^([\w-]+|\*)?((?:\.[\w-]+|\[[^\]]+\]|:not\(\[[^\]]+\]\))*)$/;
function simple(el, sel) {
  const m = PART.exec(sel.replace(/\\/g, '').replace(/^o:p$/, 'o_p'));
  if (!m) throw new Error(`the fake DOM doesn't know the selector ${sel}`);
  if (m[1] && m[1] !== '*' && m[1] !== el.localName.replace(':', '_')) return false;
  return (m[2].match(/\.[\w-]+|:not\(\[[^\]]+\]\)|\[[^\]]+\]/g) || []).every((p) => {
    if (p[0] === '.') return (el.getAttribute('class') || '').split(/\s+/).includes(p.slice(1));
    const no = p[0] === ':';
    const [, name, how, value] = /\[([\w-]+)(?:([*^]?=)"?([^"\]]*)"?)?\]/.exec(p);
    const has = el.getAttribute(name);
    const yes = has != null && (!how || (how === '=' ? has === value : how === '*=' ? has.includes(value) : has.startsWith(value)));
    return yes !== no;
  });
}
const matches = (el, list) =>
  list.split(',').some((one) => {
    const [last, ...up] = one.trim().split(/\s*>\s*/).reverse();
    let at = el;
    return simple(el, last) && up.every((s) => (at = at.parentElement) && simple(at, s));
  });

class Node {
  constructor(nodeType, nodeName, ownerDocument) {
    Object.assign(this, { nodeType, nodeName, ownerDocument, childNodes: [], parentNode: null });
  }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes.at(-1) || null; }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] || null; }
  get previousSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) - 1] || null; }
  get parentElement() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; }
  get textContent() { return this.data ?? this.childNodes.map((n) => (n.nodeType === 8 ? '' : n.textContent)).join(''); }
  get nodeValue() { return this.data ?? null; }
  remove() { if (this.parentNode) this.parentNode.childNodes = this.parentNode.childNodes.filter((n) => n !== this); this.parentNode = null; }
  before(...nodes) { nodes.forEach((n) => this.parentNode.insertBefore(n, this)); }
  after(...nodes) { const next = this.nextSibling; nodes.forEach((n) => this.parentNode.insertBefore(n, next)); }
  replaceWith(...nodes) { this.before(...nodes.filter((n) => n !== this)); this.remove(); }
}
class Element extends Node {
  constructor(localName, attrs, doc) {
    super(1, localName.toUpperCase(), doc);
    this.localName = localName;
    this.tagName = this.nodeName;
    this.namespaceURI = 'http://www.w3.org/1999/xhtml';
    this.attrs = new Map(attrs);
  }
  insertBefore(n, ref) {
    const node = typeof n === 'string' ? this.ownerDocument.createTextNode(n) : n;
    node.remove();
    const at = ref ? this.childNodes.indexOf(ref) : this.childNodes.length;
    this.childNodes = [...this.childNodes.slice(0, at), node, ...this.childNodes.slice(at)];
    node.parentNode = this;
  }
  append(...nodes) { nodes.forEach((n) => this.insertBefore(n, null)); }
  prepend(...nodes) { const first = this.firstChild; nodes.forEach((n) => this.insertBefore(n, first)); }
  replaceChildren(...nodes) { this.childNodes.forEach((n) => (n.parentNode = null)); this.childNodes = []; this.append(...nodes); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children.at(-1) || null; }
  get previousElementSibling() { const all = this.parentNode?.children || []; return all[all.indexOf(this) - 1] || null; }
  get style() { return styleOf(this.getAttribute('style') || ''); }
  get dataset() { return Object.fromEntries([...this.attrs].filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5), v])); }
  get classList() { return (this.getAttribute('class') || '').split(/\s+/).filter(Boolean); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  hasAttribute(k) { return this.attrs.has(k); }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  removeAttribute(k) { this.attrs.delete(k); }
  matches(sel) { return matches(this, sel); }
  closest(sel) { return this.matches(sel) ? this : (this.parentElement?.closest(sel) ?? null); }
  querySelectorAll(sel) { return this.children.flatMap((c) => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  get innerHTML() { return serialize(toTree(this)); }
}
const toTree = (n) =>
  n.nodeType === 3
    ? { nodeName: '#text', value: n.data }
    : { nodeName: n.localName, tagName: n.localName, namespaceURI: n.namespaceURI, attrs: [...n.attrs].map(([name, value]) => ({ name, value })), childNodes: n.childNodes.filter((c) => c.nodeType !== 8).map(toTree) };

function build(tree, doc) {
  if (tree.nodeName === '#text' || tree.nodeName === '#comment') return Object.assign(new Node(tree.value === undefined ? 8 : 3, tree.nodeName, doc), { data: tree.value ?? tree.data });
  const el = new Element(tree.tagName, tree.attrs.map((a) => [a.name, a.value]), doc);
  tree.childNodes.forEach((c) => c.nodeName !== '#documentType' && el.append(build(c, doc)));
  return el;
}

export class FakeDOMParser {
  parseFromString(html) {
    const doc = { createElement: (tag) => new Element(tag, [], doc), createTextNode: (data) => Object.assign(new Node(3, '#text', doc), { data }) };
    const root = build(parse(html).childNodes.find((n) => n.tagName === 'html'), doc);
    return Object.assign(doc, { documentElement: root, body: root.children.find((el) => el.localName === 'body'), querySelectorAll: (sel) => root.querySelectorAll(sel) });
  }
}

/** A clipboard with this on it: { 'text/html': …, files: [...] }. */
export const clipboard = ({ files = [], ...data }) => ({ files, types: Object.keys(data), getData: (type) => data[type] || '' });
