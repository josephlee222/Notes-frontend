// What browsers have and a module can't use: most of it fails without a word, so it is said where it is written, with what to use instead.
import { t } from '../../../kit/texts.js';
import { textOf, walk } from './parse.js';

/** What is written here as names with dots: window.navigator.clipboard -> 'navigator.clipboard'. */
function dotted(node) {
  const names = [];
  let at = node;
  for (; at.type === 'MemberExpression' && !at.computed; at = at.object) names.unshift(at.property.name);
  if (at.type !== 'Identifier') return null;
  names.unshift(at.name);
  return (names.length > 1 && /^(?:window|globalThis|self)$/.test(names[0]) ? names.slice(1) : names).join('.');
}
const originOf = (address) => {
  try {
    return new URL(address).origin;
  } catch {
    return null;
  }
};

const KEEPS = () => t("A module can't keep anything in the browser. Put it in the data: that is kept for the person, on all their devices.");
/** name -> [what to say, the command of the kit that does it]. Said when it is used at all. */
const NAMES = {
  localStorage: () => [KEEPS()],
  sessionStorage: () => [KEEPS()],
  indexedDB: () => [KEEPS()],
  'document.cookie': () => [KEEPS()],
  'navigator.serviceWorker': () => [t("This doesn't work in a module")],
  'navigator.geolocation': () => [t("A module can't ask where the person is")],
  'navigator.mediaDevices': () => [t("A module can't use the camera or the microphone")],
};
/** The same for what is called. */
const CALLS = {
  alert: () => [t("alert() shows nothing in a module. Use toast('…') for a short message, or tell('…') for a window."), 'toast'],
  prompt: () => [t("prompt() shows nothing in a module. Use await ask('…')."), 'ask'],
  confirm: () => [t("confirm() of the browser shows nothing in a module. Import the one of kit.js, and write await confirm('…').")],
  print: () => [t("Printing doesn't work in a module")],
  open: () => [t("A module can't open windows or websites. Show the address, and let people copy it with copyText().")],
  eval: () => [t("eval() doesn't work in a module")],
  Function: () => [t("Code can't be made from text in a module")],
  Notification: () => [t("A module can't send notifications. Set a reminder on a note instead: reminder_at.")],
  'document.write': () => [t("This doesn't work in a module")],
  'navigator.clipboard.writeText': () => [t("This doesn't work in every browser. Use copyText('…') of kit.js."), 'copyText'],
  'navigator.clipboard.readText': () => [t("A module can't read what was copied")],
};
const REACHES = new Set(['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Image']);

/** Goes through the tree and says what won't work: say(severity, node, text, fix). made: the names that the file makes itself. */
export function wrongHere(tree, { project, made, say, code, bring, hasKit }) {
  const sites = new Set(project.network.map(originOf));
  const isOwn = (name) => made.has(name.split('.')[0]);
  walk(tree, (node, parents) => {
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      const name = dotted(node.callee);
      if (!name || isOwn(name)) return;
      if (Object.hasOwn(CALLS, name) && !(name === 'confirm' && hasKit && node.callee.type === 'Identifier')) {
        const [text, instead] = CALLS[name]();
        say('warning', node.callee, text, instead && { label: t('Use {name}', { name: `${instead}()` }), changes: [...bring(instead).changes, ...awaits(node, parents, instead), { from: node.callee.start, to: node.callee.end, insert: instead }] });
      } else if (REACHES.has(name)) {
        // (Another way in: a request to a site that people weren't asked about fails.)
        const address = name === 'XMLHttpRequest' ? null : textOf(node.arguments[0]) ?? (node.arguments[0]?.type === 'TemplateLiteral' ? node.arguments[0].quasis[0].value.cooked : null);
        const origin = address && /^(?:https?|wss?):\/\/[^/]+(?:\/|$)/.test(address) ? originOf(address.replace(/^ws/, 'http')) : null;
        if (!origin || sites.has(origin)) return;
        const text = t('This module may not reach {site} yet. Add it under Details, Websites.', { site: origin.replace(/^https?:\/\//, '') });
        if (!origin.startsWith('https:')) say('warning', node.arguments[0], t('A module can only reach addresses that begin with https'));
        else say('warning', node.arguments[0], text, { label: t('Allow {site}', { site: origin.replace('https://', '') }), run: (p) => (p.network.includes(origin) ? p : { ...p, network: [...p.network, origin] }) });
      }
    } else if (node.type === 'MemberExpression' || node.type === 'Identifier') {
      const parent = parents.at(-1);
      if (node.type === 'Identifier' && parent && ((parent.type === 'MemberExpression' && parent.property === node) || (parent.type === 'Property' && parent.key === node && !parent.computed))) return;
      const name = dotted(node);
      if (!name || !Object.hasOwn(NAMES, name) || isOwn(name)) return;
      say('warning', node, NAMES[name]()[0]);
    } else if (node.type === 'AssignmentExpression') {
      const name = node.left.type === 'MemberExpression' ? dotted(node.left) : null;
      if (name && /^(?:document\.)?location(?:\.href)?$/.test(name) && !isOwn(name)) say('warning', node.left, t("This leaves the module's own page, and nothing is there then. Open another screen with go('…')."));
    } else if (['IfStatement', 'WhileStatement', 'ConditionalExpression'].includes(node.type) && node.test.type === 'AssignmentExpression' && node.test.operator === '=' && code[node.test.start - 1] === '(' && code[node.test.start - 2] !== '(') {
      const sign = code.indexOf('=', node.test.left.end);
      say('warning', node.test, t('This puts a value in. To compare two things, write ==='), { label: t('Write {name}', { name: '===' }), changes: [{ from: sign, to: sign + 1, insert: '===' }] });
    }
  });
}
/** ask() has to be waited for, where prompt() didn't. */
function awaits(node, parents, instead) {
  if (instead !== 'ask' || parents.at(-1)?.type === 'AwaitExpression') return [];
  const around = parents.findLast((p) => /Function/.test(p.type));
  return [...(around && !around.async ? [{ from: around.start, to: around.start, insert: 'async ' }] : []), { from: node.start, to: node.start, insert: 'await ' }];
}
