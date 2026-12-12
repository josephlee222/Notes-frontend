import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// Syntax colours in code blocks, with the same highlighter and colours as the reading view. The
// highlighter loads on first use (it is shared with the preview's chunk), so notes without code
// don't download it. Each block is highlighted once per version of its text.
const key = new PluginKey('codeHighlight');
let lowlight = null;
let loading = null;
const load = () =>
  (loading ||= Promise.all([import('./lowlight'), import('../../components/highlight.css')]).then(([m]) => {
    lowlight = m.default();
  }));

const cache = new WeakMap(); // code block node -> [[from, to, class]] relative to its text
const MAX = 20000;

function spans(node) {
  if (cache.has(node)) return cache.get(node);
  const text = node.textContent;
  const lang = (node.attrs.language || '').toLowerCase();
  let out = [];
  if (text && text.length < MAX && lang !== 'mermaid') {
    try {
      const tree = lang && lowlight.registered(lang) ? lowlight.highlight(lang, text) : lang ? null : lowlight.highlightAuto(text);
      if (tree) out = flatten(tree.children, 0, []).out;
    } catch {
      out = [];
    }
  }
  cache.set(node, out);
  return out;
}

function flatten(nodes, at, classes, out = []) {
  for (const n of nodes) {
    if (n.type === 'text') {
      if (classes.length) out.push([at, at + n.value.length, classes.join(' ')]);
      at += n.value.length;
    } else if (n.type === 'element') {
      const r = flatten(n.children, at, [...classes, ...(n.properties?.className || [])], out);
      at = r.at;
    }
  }
  return { out, at };
}

function build(doc) {
  const decos = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock') return true;
    for (const [a, b, cls] of spans(node)) decos.push(Decoration.inline(pos + 1 + a, pos + 1 + b, { class: cls }));
    return false;
  });
  return DecorationSet.create(doc, decos);
}

const hasCode = (doc) => {
  let found = false;
  doc.descendants((n) => {
    if (found) return false;
    if (n.type.name === 'codeBlock' && n.textContent) found = true;
    return !n.isTextblock;
  });
  return found;
};

export const CodeHighlight = Extension.create({
  name: 'codeHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: (_c, state) => (lowlight ? build(state.doc) : DecorationSet.empty),
          apply(tr, set) {
            if (tr.getMeta(key) || (lowlight && tr.docChanged)) return lowlight ? build(tr.doc) : set;
            return tr.docChanged ? set.map(tr.mapping, tr.doc) : set;
          },
        },
        view(view) {
          const check = () => {
            if (lowlight || !hasCode(view.state.doc)) return;
            load().then(() => !view.isDestroyed && view.dispatch(view.state.tr.setMeta(key, true).setMeta('addToHistory', false)));
          };
          check();
          return { update: (v, prev) => v.state.doc !== prev.doc && check() };
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ];
  },
});
