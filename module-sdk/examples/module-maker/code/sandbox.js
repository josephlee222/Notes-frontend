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

const KEEPS = () => t('Not available in modules. Use a variable.');
/** name -> [what to say, the command of the kit that does it]. Said when it is used at all. */
const NAMES = {
  localStorage: () => [KEEPS()],
  sessionStorage: () => [KEEPS()],
  indexedDB: () => [KEEPS()],
  'document.cookie': () => [KEEPS()],
  'navigator.serviceWorker': () => [t('Not available in modules')],
  'navigator.geolocation': () => [t("Modules can't access user location")],
  'navigator.mediaDevices': () => [t("Modules can't use the camera or microphone")],
};
/** The same for what is called. */
const CALLS = {
  alert: () => [t('alert() not available in modules. Use toast() or tell().'), 'toast'],
  prompt: () => [t('prompt() not available in modules. Use await ask().'), 'ask'],
  confirm: () => [t('Import confirm from kit.js and use await confirm().')],
  print: () => [t("Modules can't print")],
  open: () => [t("Modules can't open websites. Copy the URL with copyText().")],
  eval: () => [t('eval() not available in modules')],
  Function: () => [t('Function() not available in modules')],
  Notification: () => [t("Modules can't send notifications. Set a note's reminder_at.")],
  'document.write': () => [t('Not available in modules')],
  'navigator.clipboard.writeText': () => [t('Not supported in all browsers. Use copyText().'), 'copyText'],
  'navigator.clipboard.readText': () => [t("Modules can't read the clipboard")],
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
        const text = t('Website {site} not allowed', { site: origin.replace(/^https?:\/\//, '') });
        if (!origin.startsWith('https:')) say('warning', node.arguments[0], t('URL must start with https://'));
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
      if (name && /^(?:document\.)?location(?:\.href)?$/.test(name) && !isOwn(name)) say('warning', node.left, t('Leaves the module. Use go() to open a screen.'));
    } else if (['IfStatement', 'WhileStatement', 'ConditionalExpression'].includes(node.type) && node.test.type === 'AssignmentExpression' && node.test.operator === '=' && code[node.test.start - 1] === '(' && code[node.test.start - 2] !== '(') {
      const sign = code.indexOf('=', node.test.left.end);
      say('warning', node.test, t('Assignment in condition. Use === to compare.'), { label: t('Use {name}', { name: '===' }), changes: [{ from: sign, to: sign + 1, insert: '===' }] });
    }
  });
}
/** ask() has to be waited for, where prompt() didn't. */
function awaits(node, parents, instead) {
  if (instead !== 'ask' || parents.at(-1)?.type === 'AwaitExpression') return [];
  const around = parents.findLast((p) => /Function/.test(p.type));
  return [...(around && !around.async ? [{ from: around.start, to: around.start, insert: 'async ' }] : []), { from: node.start, to: node.start, insert: 'await ' }];
}
