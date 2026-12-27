// What makes a module package installable, for pack.mjs: the server's own rules (app/modules/custom/__init__.py in the
// backend; it checks again and has the last word), plus the mistakes that install fine and then do nothing. No
// dependencies, and nothing here reads files, so rules.test.js can try it on made-up packages.
import { posix } from 'node:path';

export const LIMITS = { zipMB: 10, unpackedMB: 25, files: 500, path: 200 };
const FILE_TYPES = ['.html', '.js', '.mjs', '.css', '.json', '.map', '.txt', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff2', '.wasm'];
const HOST_APIS = [1, 2];
const PERMISSIONS = ['notes.read', 'notes.write', 'labels.read', 'storage', 'uploads', 'events', 'webhooks'];
const SLOTS = ['page', 'settings', 'panel', 'codeblock', 'note_action', 'command'];
const EVENTS = ['note.created', 'note.updated', 'note.deleted'];
// Ids of the app's own modules, and ones it keeps for itself.
const TAKEN = [
  ...['tasks', 'calendar', 'reminders', 'graph', 'templates', 'marketplace', 'notebooks', 'comments', 'lock', 'attachments', 'media', 'diagrams', 'math', 'live', 'ai'],
  ...['core', 'custom', 'admin', 'settings', 'notes', 'api', 'app', 'ext', 'module', 'modules', 'sdk'],
];
const OWN_LANGUAGES = ['mermaid', 'math', 'latex', 'katex', 'tex'];

const ID = /^[a-z][a-z0-9-]{2,31}$/;
const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(-[0-9A-Za-z.-]{1,20})?$/;
const LANGUAGE = /^[a-z][a-z0-9-]{0,29}$/;
const ORIGIN = /^https:\/\/([a-z0-9.-]+)(?::([1-9]\d{0,4}))?$/;
const HOOK = /^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::([1-9]\d{0,4}))?(?:\/[!-~]*)?$/;

const list = (words) => words.join(', ');
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sizeOf = (text) => new TextEncoder().encode(text).length;
// Characters as the server counts them: an emoji is one.
const lengthOf = (text) => [...text].length;
const ending = (path) => posix.extname(path).toLowerCase();

/** What is wrong with module.json (`m`), as sentences. `files`: the package's paths. */
export function manifestProblems(m, files) {
  if (!isObject(m)) return ['module.json must hold an object: { "id": … }'];
  const problems = [];
  const say = (text) => problems.push(`module.json: ${text}`);
  const has = new Set(files);
  const text = (v, what, limit, required = true) => {
    if (v == null && !required) return;
    if (typeof v !== 'string' || !v.trim() || lengthOf(v.trim()) > limit) say(`${what} must be text of 1 to ${limit} characters`);
  };
  const page = (v, what) => (typeof v === 'string' && v.endsWith('.html') && has.has(v)) || say(`${what} must name an .html file in the folder${typeof v === 'string' ? ` (there is no "${v}")` : ''}`);

  if (typeof m.id !== 'string' || !ID.test(m.id)) say('"id" must be 3 to 32 lower case letters, digits or dashes, starting with a letter');
  else if (TAKEN.includes(m.id)) say(`"${m.id}" is taken by the app itself; choose another "id"`);
  text(m.name, '"name"', 60);
  text(m.summary, '"summary"', 200, false);
  if (typeof m.version !== 'string' || !VERSION.test(m.version)) say('"version" must be three numbers in quotes, like "1.0.0"');
  if (!HOST_APIS.includes(m.hostApi)) say(`"hostApi" must be ${HOST_APIS.join(' or ')}, without quotes`);
  page(m.entry === undefined ? 'index.html' : m.entry, '"entry"');
  if (m.icon != null && !(has.has(m.icon) && /\.(svg|png)$/.test(m.icon))) say('"icon" must name an .svg or .png file in the folder');

  const permissions = Array.isArray(m.permissions) ? m.permissions : [];
  if ((m.permissions !== undefined && !Array.isArray(m.permissions)) || permissions.some((p) => !PERMISSIONS.includes(p) && p !== 'ui')) say(`"permissions" may hold ${list(PERMISSIONS)}`);

  const slots = m.slots;
  if (!Array.isArray(slots) || !slots.length || slots.length > 20) say('"slots" must list 1 to 20 places where the module shows, like [{ "type": "page" }]');
  else {
    const seen = new Set();
    for (const s of slots) {
      if (!isObject(s) || !SLOTS.includes(s.type)) {
        say(`each slot needs a "type": ${list(SLOTS)}`);
        continue;
      }
      if (s.entry !== undefined) page(s.entry, `the ${s.type} slot's "entry"`);
      const titled = ['page', 'panel', 'note_action', 'command'].includes(s.type);
      if (titled || s.type === 'codeblock') text(s.title, `the ${s.type} slot's "title"`, 40, titled && s.type !== 'page');
      if (s.type === 'codeblock') {
        if (typeof s.language !== 'string' || !LANGUAGE.test(s.language) || OWN_LANGUAGES.includes(s.language)) say(`a codeblock slot needs a "language" of its own (lower case letters, digits, dashes; not ${list(OWN_LANGUAGES)})`);
        if (s.template != null && (typeof s.template !== 'string' || lengthOf(s.template) > 2000 || s.template.includes('```'))) say('a codeblock slot\'s "template" must be text of up to 2000 characters without ```');
      }
      const title = titled || s.type === 'codeblock' ? String(s.language || s.title || m.name).trim() : '';
      const key = s.type === 'page' || s.type === 'settings' ? s.type : `${s.type} ${title}`;
      if (seen.has(key)) say(`the ${s.type} slot is listed twice`);
      seen.add(key);
    }
  }

  const network = m.network === undefined ? [] : m.network;
  if (!Array.isArray(network) || network.length > 10) say('"network" lists up to 10 https origins');
  else
    for (const origin of network) {
      const [, host, port] = (typeof origin === 'string' && ORIGIN.exec(origin)) || [];
      if (!host || host.includes('..') || host.endsWith('.') || port > 65535) say(`"${origin}" in "network" must be an https origin, like https://api.example.com (no path, no wildcard)`);
    }

  const hook = m.webhook;
  if ((hook != null) !== permissions.includes('webhooks')) say('"webhook" and the "webhooks" permission go together');
  if (hook != null) {
    if (!isObject(hook)) say('"webhook" must be an object with a "url"');
    else {
      const found = typeof hook.url === 'string' && hook.url.length <= 500 && !hook.url.includes('#') && HOOK.exec(hook.url);
      if (!found || found[1] > 65535) say('the webhook\'s "url" must be an https address, like https://hooks.example.com/notes');
      if (hook.events !== undefined && (!Array.isArray(hook.events) || !hook.events.length || hook.events.some((e) => !EVENTS.includes(e)))) say(`the webhook's "events" may hold ${list(EVENTS)}`);
      const include = hook.include === undefined ? 'ids' : hook.include;
      if (include !== 'ids' && include !== 'note') say('the webhook\'s "include" must be ids or note');
      if (include === 'note' && !permissions.includes('notes.read')) say('a webhook that includes the note also needs notes.read');
    }
  }
  return problems;
}

/** What the server refuses about the files themselves. `files`: Map of path -> bytes, module.json among them. */
export function fileProblems(files) {
  const problems = [];
  const paths = [...files.keys()];
  const total = [...files.values()].reduce((n, body) => n + body.length, 0);
  if (paths.length > LIMITS.files) problems.push(`${paths.length} files: a package holds up to ${LIMITS.files}`);
  if (total > LIMITS.unpackedMB * 1024 * 1024) problems.push(`${(total / 1024 / 1024).toFixed(1)} MB in all: a package holds up to ${LIMITS.unpackedMB} MB`);
  const seen = new Map();
  for (const path of paths) {
    const type = ending(path);
    if (path !== 'module.json' && !FILE_TYPES.includes(type)) problems.push(`${path}: ${type ? `${type} files` : 'files without an ending'} can't be in a package (only ${list(FILE_TYPES)})`);
    if (sizeOf(path) > LIMITS.path || path.includes('\\') || /^[A-Za-z]:/.test(path)) problems.push(`${path}: a package can't hold a file with this name`);
    const twin = seen.get(path.toLowerCase());
    if (twin) problems.push(`${path} and ${twin} differ only in capitals: rename one`);
    seen.set(path.toLowerCase(), path);
  }
  return problems;
}

// Scripts that are data for others to read, which a page may hold.
const DATA = /^(?!.*(?:javascript|ecmascript|module|importmap|speculationrules)).+/i;
const attribute = (tag, name) => {
  const found = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return found ? (found[1] ?? found[2] ?? found[3]) : null;
};

/**
 * What installs and then doesn't work, in one page. Browsers say so only in their console, and the app goes on saying
 * that the module is loading. `files`: the package's paths, to see whether what the page asks for is there.
 */
export function pageProblems(path, html, files) {
  const problems = [];
  const has = new Set(files);
  // Comments and the texts of scripts and styles become spaces, so what is left keeps its lines.
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  const text = html.replace(/<!--[\s\S]*?(?:-->|$)/g, blank).replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(?=<\/\2|$)/gi, (all, open, name, body) => open + blank(body));
  for (const { 0: tag, 1: raw, index } of text.matchAll(/<([a-z][a-z0-9-]*)\b(?:"[^"]*"|'[^']*'|[^"'>])*>/gi)) {
    const say = (what) => problems.push(`${path}, line ${text.slice(0, index).split('\n').length}: ${what}`);
    const name = raw.toLowerCase();
    const handler = /\s(on[a-z]+)\s*=/i.exec(tag.replace(/"[^"]*"|'[^']*'/g, '""'));
    if (handler) say(`${handler[1]}= never runs in a module. Give the element an id and use addEventListener in a .js file`);
    const src = name === 'script' ? attribute(tag, 'src') : name === 'link' && /stylesheet|modulepreload|preload/i.test(attribute(tag, 'rel') || '') ? attribute(tag, 'href') : null;
    if (name === 'script' && src == null) {
      if (!DATA.test(attribute(tag, 'type') || '')) say('a script written in the page never runs in a module. Put it in a .js file: <script type="module" src="./app.js"></script>');
      continue;
    }
    if (src == null) continue;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) {
      if (!/^data:/i.test(src) || name === 'script') say(`${src.slice(0, 80)} is on another website, which a module can't load ${name === 'script' ? 'scripts' : 'this'} from. Put a copy in the folder`);
    } else if (src.startsWith('/')) say(`${src} is looked for outside the module. Write ./${src.replace(/^\/+/, '')} (with Vite: base: './')`);
    else {
      let file = src.split(/[?#]/)[0];
      try {
        file = decodeURIComponent(file);
      } catch {
        /* as it is written */
      }
      const at = posix.normalize(posix.join(posix.dirname(path), file));
      if (!has.has(at)) say(`${src} isn't in the folder`);
    }
  }
  return problems;
}

/**
 * Everything about a package: { errors, warnings }. The server refuses one with errors; one with warnings installs, and then
 * part of it doesn't work. `files`: Map of path -> bytes.
 */
export function check(files) {
  const errors = fileProblems(files);
  const warnings = [];
  const decode = (body) => new TextDecoder().decode(body);
  if (!files.has('module.json')) errors.unshift('There is no module.json in this folder');
  else {
    try {
      errors.push(...manifestProblems(JSON.parse(decode(files.get('module.json'))), files.keys()));
    } catch (e) {
      errors.push(`module.json isn't valid JSON: ${e.message}`);
    }
  }
  for (const [path, body] of files) if (ending(path) === '.html') warnings.push(...pageProblems(path, decode(body), files.keys()));
  return { errors, warnings };
}
