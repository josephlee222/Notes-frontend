// What makes a module package installable, for pack.mjs: the server's own rules (app/modules/custom/__init__.py in the
// backend; it checks again and has the last word), plus the mistakes that install fine and then do nothing. No
// dependencies, and nothing here reads files, so rules.test.js can try it on made-up packages, and the module maker runs
// it in the browser.

export const LIMITS = { zipMB: 10, unpackedMB: 25, files: 500, path: 200, manifestKB: 100, languages: 30 };
const FILE_TYPES = ['.html', '.js', '.mjs', '.css', '.json', '.map', '.txt', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.woff2', '.wasm'];
const HOST_APIS = [1, 2];
const PERMISSIONS = ['notes.read', 'notes.write', 'labels.read', 'storage', 'uploads', 'events', 'webhooks', 'packages', 'gallery'];
// (Not where changes are sent to: people agree to that with the address of it.)
const OPTIONAL = PERMISSIONS.filter((p) => p !== 'webhooks');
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
const TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/;
const ORIGIN = /^https:\/\/([a-z0-9.-]+)(?::([1-9]\d{0,4}))?$/;
const HOOK = /^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::([1-9]\d{0,4}))?(?:\/[!-~]*)?$/;

const list = (words) => words.join(', ');
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sizeOf = (text) => new TextEncoder().encode(text).length;
// Characters as the server counts them: an emoji is one.
const lengthOf = (text) => [...text].length;
const ending = (path) => /[^/](\.[^./]*)$/.exec(path)?.[1].toLowerCase() || '';
/** Where a relative address in a file leads to: whereTo('a/b.html', '../c.js') is 'c.js'. */
function whereTo(from, file) {
  const at = from.split('/').slice(0, -1);
  for (const part of file.split('/')) {
    if (part === '..' && at.length && at.at(-1) !== '..') at.pop();
    else if (part && part !== '.') at.push(part);
  }
  return at.join('/');
}

/** What is wrong with module.json (`m`), as sentences. `files`: the package's paths. */
export function manifestProblems(m, files) {
  if (!isObject(m)) return ['module.json must hold an object: { "id": … }'];
  const problems = [];
  const say = (text) => problems.push(`module.json: ${text}`);
  const has = new Set(files);
  // A text people see: from[key], and in other languages from["<key>_localized"], where each has the same rules. whose: '' or
  // "the panel slot's ".
  const said = (from, key, whose, check, required = true) => {
    const texts = from[`${key}_localized`];
    const what = `${whose}"${key}_localized"`;
    if (from[key] != null || required) check(from[key], `${whose}"${key}"`);
    if (texts == null) return;
    if (from[key] == null) say(`${what} needs a "${key}" too, for every other language`);
    else if (!isObject(texts) || Object.keys(texts).length > LIMITS.languages || Object.keys(texts).some((tag) => !TAG.test(tag))) say(`${what} must hold a text for each language, like { "ja": "…", "zh-Hant": "…" }, for up to ${LIMITS.languages} of them`);
    else for (const [tag, v] of Object.entries(texts)) check(v, `"${tag}" in ${what}`);
  };
  const upTo = (limit) => (v, what) => {
    if (typeof v !== 'string' || !v.trim() || lengthOf(v.trim()) > limit) say(`${what} must be text of 1 to ${limit} characters`);
  };
  const template = (v, what) => {
    if (typeof v !== 'string' || lengthOf(v) > 2000 || v.includes('```')) say(`${what} must be text of up to 2000 characters without \`\`\``);
  };
  const page = (v, what) => (typeof v === 'string' && v.endsWith('.html') && has.has(v)) || say(`${what} must name an .html file in the folder${typeof v === 'string' ? ` (there is no "${v}")` : ''}`);

  if (typeof m.id !== 'string' || !ID.test(m.id)) say('"id" must be 3 to 32 lower case letters, digits or dashes, starting with a letter');
  else if (TAKEN.includes(m.id)) say(`"${m.id}" is taken by the app itself; choose another "id"`);
  said(m, 'name', '', upTo(60));
  said(m, 'summary', '', upTo(200), false);
  if (typeof m.version !== 'string' || !VERSION.test(m.version)) say('"version" must be three numbers in quotes, like "1.0.0"');
  if (!HOST_APIS.includes(m.hostApi)) say(`"hostApi" must be ${HOST_APIS.join(' or ')}, without quotes`);
  page(m.entry === undefined ? 'index.html' : m.entry, '"entry"');
  if (m.icon != null && !(has.has(m.icon) && /\.(svg|png)$/.test(m.icon))) say('"icon" must name an .svg or .png file in the folder');

  const permissions = Array.isArray(m.permissions) ? m.permissions : [];
  if ((m.permissions !== undefined && !Array.isArray(m.permissions)) || permissions.some((p) => !PERMISSIONS.includes(p) && p !== 'ui')) say(`"permissions" may hold ${list(PERMISSIONS)}`);
  // What it can do without, and asks for when somebody wants it.
  const optional = m.optionalPermissions === undefined ? [] : m.optionalPermissions;
  if (!Array.isArray(optional) || optional.length > OPTIONAL.length || optional.some((p) => !OPTIONAL.includes(p))) say(`"optionalPermissions" may hold ${list(OPTIONAL)}`);
  else for (const p of new Set(optional)) if (permissions.includes(p)) say(`"${p}" is in "permissions" and in "optionalPermissions"`);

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
      if (titled || s.type === 'codeblock') said(s, 'title', `the ${s.type} slot's `, upTo(40), titled && s.type !== 'page');
      if (s.type === 'codeblock') {
        if (typeof s.language !== 'string' || !LANGUAGE.test(s.language) || OWN_LANGUAGES.includes(s.language)) say(`a codeblock slot needs a "language" of its own (lower case letters, digits, dashes; not ${list(OWN_LANGUAGES)})`);
        said(s, 'template', "the codeblock slot's ", template, false);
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
  if (sizeOf(JSON.stringify(m)) > LIMITS.manifestKB * 1024) say(`its texts are over ${LIMITS.manifestKB} KB together`);
  return problems;
}

/**
 * The texts in module.json (one without problems) that lack a language which others there have: people who read it then see
 * both mixed. As sentences, one for each text.
 */
export function missingLanguages(m) {
  const texts = [
    { from: m, key: 'name', what: '"name"' },
    { from: m, key: 'summary', what: '"summary"' },
    ...m.slots.flatMap((s) => ['title', 'template'].map((key) => ({ from: s, key, what: `"${key}" of the ${s.type} slot${s.language ? ` "${s.language}"` : ''}` }))),
  ].filter(({ from, key }) => from[key] != null);
  const tagsOf = ({ from, key }) => Object.keys(from[`${key}_localized`] || {});
  // (As the app takes them, see src/i18n/languages.js: zh-TW also serves zh-Hant, and zh both kinds of Chinese.)
  const script = (tag) => {
    try {
      const { language, script: kind } = new Intl.Locale(tag).maximize();
      return `${language}-${kind}`;
    } catch {
      return tag;
    }
  };
  const serves = (own, tag) => script(own) === script(tag) || own === tag.split('-')[0];
  const all = [...new Set(texts.flatMap(tagsOf))];
  return texts.flatMap((text) => {
    // (A title that is the module's name is translated with it.)
    const has = text.key === 'title' && text.from.title === m.name ? [...tagsOf(text), ...tagsOf(texts[0])] : tagsOf(text);
    const missing = all.filter((tag) => !has.some((own) => serves(own, tag)));
    return missing.length ? [`module.json: ${text.what} isn't in ${list(missing)}`] : [];
  });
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
      if (!has.has(whereTo(path, file))) say(`${src} isn't in the package`);
    }
  }
  return problems;
}

/**
 * Everything about a package: { errors, warnings, hints }. The server refuses one with errors; one with warnings installs, and
 * then part of it doesn't work; hints are what could be better. `files`: Map of path -> bytes.
 */
export function check(files) {
  const errors = fileProblems(files);
  const warnings = [];
  const hints = [];
  const decode = (body) => new TextDecoder().decode(body);
  if (!files.has('module.json')) errors.unshift('There is no module.json in this folder');
  else {
    try {
      const manifest = JSON.parse(decode(files.get('module.json')));
      const problems = manifestProblems(manifest, files.keys());
      // (As of an emoji that was cut in two. Written out it is "\ud83d", and no text that could be kept.)
      if (/\\ud[89a-f][\da-f]{2}/i.test(JSON.stringify(manifest).replace(/\\\\/g, ''))) problems.push('module.json has half a character in one of its texts');
      errors.push(...problems);
      if (!problems.length) hints.push(...missingLanguages(manifest));
    } catch (e) {
      errors.push(`module.json isn't valid JSON: ${e.message}`);
    }
  }
  // (A browser asks for them as it should, and the server looks for another name.)
  for (const path of files.keys()) if (/[^ -~]/.test(path)) warnings.push(`${path}: the app can't find a file with such letters in its name. Use a to z, digits, - and _`);
  for (const [path, body] of files) if (ending(path) === '.html') warnings.push(...pageProblems(path, decode(body), files.keys()));
  return { errors, warnings, hints };
}
