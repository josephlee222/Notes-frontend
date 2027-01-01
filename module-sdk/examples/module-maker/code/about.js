// What a name in the code is, in a small card: beside the list while typing, under the pointer, and when it is asked for. Plain elements, because that is what
// CodeMirror takes.
import { javascriptLanguage } from '@codemirror/lang-javascript';
import { highlightCode } from '@lezer/highlight';
import { t } from 'notes-kit/react';
import { completionsAt } from './complete.js';
import { styleOf } from './look.js';

function el(tag, more = {}, ...children) {
  const node = Object.assign(document.createElement(tag), more);
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

const LINK = /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
/** The first sentence of an explanation, without any marks: for one line. */
export const brief = (text) => {
  const plain = String(Array.isArray(text) ? text[0] : text || '').replace(LINK, (all, code, words) => code ?? words);
  return /^.*?(?:[。：]|[.:](?=\s|$))|^.*$/su.exec(plain)[0].replace(/[.。:：]$/u, '');
};
/** An explanation as the guide has it: `code` and [words](entry). */
function rich(text, onGuide) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    out.push(text.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[1] != null) out.push(el('code', { textContent: m[1] }));
    else out.push(el('button', { type: 'button', className: 'cm-link', textContent: m[2], onclick: () => onGuide(m[3]) }));
  }
  return [...out, text.slice(at)];
}
/** Code in the colours of the editor. */
function colored(code, mode) {
  const pre = el('pre');
  const put = (text, classes) => pre.append(classes ? el('span', { className: classes, textContent: text }) : text);
  highlightCode(code, javascriptLanguage.parser.parse(code), styleOf(mode), put, () => pre.append('\n'));
  return pre;
}

/**
 * The card for something from completionsAt(). world: { mode, tg (the guide's words in this language), onGuide(id) }. short: only what it does, for what opens by itself
 * while the pointer passes.
 */
export function cardOf(option, { mode, tg, onGuide, short = false }) {
  const { entry, label, detail, about } = option;
  const box = el('div', { className: 'cm-about-body' });
  const card = el('div', { className: 'cm-about' }, box);
  if (!entry) {
    const type = about?.type && tg(about.type);
    box.append(el('div', { className: 'cm-about-head' }, el('span', { className: 'cm-about-name', textContent: label }), type && el('span', { className: 'cm-about-tag', textContent: type })));
    if (about?.text || detail) box.append(el('p', {}, ...rich(about?.text ? tg(about.text) : detail, onGuide)));
    return card;
  }
  const text = Array.isArray(entry.text) ? entry.text.find((one) => typeof one === 'string') : entry.text;
  box.append(
    el(
      'div',
      { className: 'cm-about-head' },
      el('span', { className: 'cm-about-name', textContent: entry.code && entry.code.length < 60 ? entry.code.replace(/^await /, '') : entry.id }),
      entry.permission && el('span', { className: 'cm-about-tag', textContent: t('needs {permission}', { permission: entry.permission }) }),
    ),
    el('p', {}, ...rich(tg(text || ''), onGuide)),
  );
  const params = short ? [] : (entry.params || []).slice(0, 7);
  if (params.length) {
    const list = el('dl');
    let of = null;
    for (const p of params) {
      if (p.of && p.of !== of) list.append(el('div', { className: 'cm-about-of' }, ...rich(t('In `{name}`:', { name: p.of }))));
      of = p.of;
      list.append(el('div', { className: of ? 'cm-about-in' : '' }, el('dt', {}, p.name, el('span', { textContent: p.type ? tg(p.type) : '' })), el('dd', {}, ...rich(tg(p.text || ''), onGuide))));
    }
    box.append(list);
  }
  if (entry.example && !short) box.append(colored(entry.example, mode));
  card.append(el('div', { className: 'cm-about-foot' }, el('button', { type: 'button', textContent: t('Open in the guide'), onclick: () => onGuide(entry.id) })));
  return card;
}

const WORD = /[\p{L}\p{N}_$]/u;
/**
 * What the name at this place is: { from, to, option }, or null. where: what the place is in ('text', 'comment' or ''). It is looked up like what could go on there, so both always
 * say the same.
 */
export function nameAt({ code, pos, where, ...world }) {
  if (where === 'comment') return null;
  let [from, to] = [pos, pos];
  if (where === 'text') {
    while (from > 0 && !/['"`\n]/.test(code[from - 1])) from--;
    while (to < code.length && !/['"`\n]/.test(code[to])) to++;
  } else {
    while (from > 0 && WORD.test(code[from - 1])) from--;
    while (to < code.length && WORD.test(code[to])) to++;
  }
  const word = code.slice(from, to);
  if (!word || word.length > 80) return null;
  const option = completionsAt({ ...world, code, pos: to, where, explicit: true })?.options.find((o) => o.label === word && o.kind !== 'text');
  return option ? { from, to, option } : null;
}
