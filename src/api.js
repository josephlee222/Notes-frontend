import { API_BASE, MAX_UPLOAD_MB } from './config';
import { accountChanged, sessionSignal } from './session';
import { rememberSize } from './media';
import { serverText, t, tn } from './i18n';

const TOKEN_KEY = 'notes.token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.status = status;
    // The server's machine-readable reason (e.g. consent_needed) and details, when it sends them.
    this.code = data?.code || null;
    this.data = data;
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// A 401 can come from a request that was already in flight when this device got a new token
// (password change, "sign out other devices"), so check again with the current token before
// treating the session as ended.
let verifying = null;
function verifySession() {
  verifying ||= new Promise((r) => setTimeout(r, 800))
    .then(async () => {
      const t = getToken();
      if (!t) return;
      const res = await fetch(`${API_BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${t}` } });
      if (res.status === 401 && getToken() === t) onUnauthorized();
    })
    .catch(() => {})
    .finally(() => (verifying = null));
}

// A gateway error (the proxy or Cloudflare couldn't reach the API) usually means the request never got
// there, so requests that are safe to repeat are tried once more after a short random wait. POSTs only
// opt in with retry: true when sending them twice does no harm (signing in, live-editing exchanges).
const GATEWAY = new Set([502, 503, 504]);
const REPEATABLE = new Set(['GET', 'HEAD', 'PUT', 'DELETE']);
// A connection can also just go quiet (a phone that changes networks). An upload nothing was heard of for this long is lost.
const UPLOAD_QUIET = 90_000;
// What a failed request says: the server's own words for what it refuses, or `other` when it gave none. When it broke down,
// or the proxy in front of it answers instead, its words are for whoever looks after it.
const problem = (status, data, other) => (status >= 500 ? t('Something went wrong on the server. Try again.') : serverText(data?.error) || other);
const pause = () => new Promise((r) => setTimeout(r, 300 + Math.random() * 400));

export async function api(path, { method = 'GET', body, form, auth = true, cache, retry } = {}) {
  const headers = {};
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  // Signed-in requests are cancelled together when the account signs out.
  const signal = auth && token ? sessionSignal() : undefined;
  const repeatable = retry ?? REPEATABLE.has(method);
  let res;
  for (let attempt = 0; ; attempt++) {
    const last = !repeatable || attempt > 0;
    try {
      res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload, signal, ...(cache ? { cache } : {}) });
    } catch {
      if (signal?.aborted) throw new ApiError(t('Signed out'), 0);
      if (last || !navigator.onLine) throw new ApiError(t('Network unavailable'), 0);
      await pause();
      continue;
    }
    if (last || !GATEWAY.has(res.status)) break;
    await pause();
    if (signal?.aborted) throw new ApiError(t('Signed out'), 0);
  }
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    // 401 means the session ended (signed out elsewhere or password changed): sign in again.
    if (auth && res.status === 401 && token) verifySession();
    if (res.status === 429) {
      const wait = Number(res.headers.get('Retry-After'));
      const mins = wait > 0 ? Math.ceil(wait / 60) : 0;
      throw new ApiError(
        mins
          ? tn(mins, 'Too many attempts. Try again in {n} minute.', 'Too many attempts. Try again in {n} minutes.')
          : serverText(data?.error) || t('Too many attempts. Please wait a few minutes and try again.'),
        429,
        data,
      );
    }
    // A feature module was turned off (by an admin, or on another device): refresh the account so the app hides it.
    // A custom module that needs consent again (an update asked for more) refreshes it the same way.
    if (res.status === 403 && (data?.code === 'module_disabled' || data?.code === 'consent_needed')) {
      window.dispatchEvent(new Event(MODULES_STALE));
    }
    throw new ApiError(problem(res.status, data, t('Request failed ({status})', { status: res.status })), res.status, data);
  }
  if (auth && data && typeof data.token === 'string' && (path === '/api/auth/me' || path === '/api/auth/logout-all')) {
    // A fresh token for this device: after a password change or "sign out other devices" always, and with the account
    // when the old one is a week old. It is kept only while the sign-in it is for is still there: another window may have
    // signed out meanwhile, or in as someone else, and a renewed one must not replace what came after it.
    const now = getToken();
    if (method === 'GET' ? now === token : now && !accountChanged()) setToken(data.token);
    delete data.token; // (it isn't part of the account, which stays on the device in notes.user)
  }
  return data;
}

/** Fired when the server says a module is off, so AuthContext refreshes the user's module list. (detail 'changed': it was
 *  changed from here.) */
export const MODULES_STALE = 'notes:modules-stale';
// "Allow AI apps" is the AI apps module: after changing it (or connecting, which turns it on), refresh the list.
const modulesChanged = (r) => (window.dispatchEvent(new CustomEvent(MODULES_STALE, { detail: 'changed' })), r);

export const Api = {
  config: () => api('/api/config', { auth: false }),
  login: (username, password) => api('/api/auth/login', { method: 'POST', body: { username, password }, auth: false, retry: true }),
  register: (username, password, display_name) =>
    api('/api/auth/register', { method: 'POST', body: { username, password, display_name }, auth: false }),
  me: () => api('/api/auth/me'),
  updateMe: (body) => api('/api/auth/me', { method: 'PUT', body }),
  // push_endpoint: this device's push subscription, which the server keeps while it drops the other devices'.
  logoutAll: (push_endpoint) => api('/api/auth/logout-all', { method: 'POST', body: { keep_current: true, push_endpoint } }),
  // A full listing (no `since`) includes trashed notes so Trash is complete on a new device.
  listNotes: (since) => api(`/api/notes${since ? `?since=${encodeURIComponent(since)}` : '?include_deleted=true'}`),
  putNote: (note) => api(`/api/notes/${encodeURIComponent(note.id)}`, { method: 'PUT', body: note }),
  // The settings that changed in many notes: [{ id, <settings>, base_settings, settings_at }], see pushTogether in sync.js.
  putSettings: (items) => api('/api/notes/settings', { method: 'POST', body: { items }, retry: true }),
  // Change only your own pin, archive, colour, labels or reminder (works on notes shared view-only).
  patchMine: (id, body) => api(`/api/notes/${encodeURIComponent(id)}/mine`, { method: 'PATCH', body }),
  // Erases the note. One that isn't in Trash there and holds something only goes to Trash, unless trashed says the
  // person deleted it from Trash here (which the server may not know yet).
  purgeNote: (id, trashed) => api(`/api/notes/${encodeURIComponent(id)}/permanent${trashed ? '?trashed=1' : ''}`, { method: 'DELETE' }),
  // Erases many notes that are in Trash.
  purgeNotes: (ids) => api('/api/notes/bulk', { method: 'POST', body: { ids, action: 'purge' }, retry: true }),
  versions: (id) => api(`/api/notes/${encodeURIComponent(id)}/versions?brief=1`),
  version: (id, vid) => api(`/api/notes/${encodeURIComponent(id)}/versions/${vid}`),
  share: (id) => api(`/api/notes/${encodeURIComponent(id)}/share`, { method: 'POST' }),
  unshare: (id) => api(`/api/notes/${encodeURIComponent(id)}/share`, { method: 'DELETE' }),
  shared: (shareId) => api(`/api/shared/${encodeURIComponent(shareId)}`, { auth: false }),
  // Public notebooks: a label published as a read-only site.
  notebooks: () => api('/api/notebooks'),
  createNotebook: (body) => api('/api/notebooks', { method: 'POST', body }),
  updateNotebook: (id, body) => api(`/api/notebooks/${id}`, { method: 'PATCH', body }),
  deleteNotebook: (id) => api(`/api/notebooks/${id}`, { method: 'DELETE' }),
  // What names a label besides notes (public notebooks, AI apps limited to it), and what became of a label.
  labelUses: () => api('/api/labels/uses'),
  labelMoved: (body) => api('/api/labels/moved', { method: 'POST', body }),
  publicUser: (u) => api(`/api/public/u/${encodeURIComponent(u)}`, { auth: false, cache: 'no-cache' }),
  publicNotebook: (u, slug) => api(`/api/public/u/${encodeURIComponent(u)}/${encodeURIComponent(slug)}`, { auth: false, cache: 'no-cache' }),
  publicNote: (u, slug, id) => api(`/api/public/u/${encodeURIComponent(u)}/${encodeURIComponent(slug)}/notes/${encodeURIComponent(id)}`, { auth: false, cache: 'no-cache' }),
  // Comments on shared notes.
  comments: (id, since) => api(`/api/notes/${encodeURIComponent(id)}/comments${since ? `?since=${encodeURIComponent(since)}` : ''}`),
  addComment: (id, body, anchor) => api(`/api/notes/${encodeURIComponent(id)}/comments`, { method: 'POST', body: { body, ...(anchor ? { anchor } : {}) } }),
  updateComment: (id, cid, body) => api(`/api/notes/${encodeURIComponent(id)}/comments/${cid}`, { method: 'PATCH', body }),
  deleteComment: (id, cid) => api(`/api/notes/${encodeURIComponent(id)}/comments/${cid}`, { method: 'DELETE' }),
  vapidKey: () => api('/api/push/vapid-public-key'),
  pushSubscribe: (subscription) => api('/api/push/subscribe', { method: 'POST', body: { subscription } }),
  pushUnsubscribe: (endpoint) => api('/api/push/unsubscribe', { method: 'POST', body: { endpoint } }),
  deleteAccount: (password) => api('/api/auth/me', { method: 'DELETE', body: { password } }),
  collaborators: (id) => api(`/api/notes/${encodeURIComponent(id)}/collaborators`),
  addCollaborator: (id, username, permission) =>
    api(`/api/notes/${encodeURIComponent(id)}/collaborators`, { method: 'POST', body: { username, permission } }),
  removeCollaborator: (id, userId) => api(`/api/notes/${encodeURIComponent(id)}/collaborators/${userId}`, { method: 'DELETE' }),
  getNote: (id) => api(`/api/notes/${encodeURIComponent(id)}`),
  stats: () => api('/api/admin/stats'),
  activity: (limit = 10, offset = 0) => api(`/api/admin/activity?limit=${limit}&offset=${offset}`),
  marketplace: ({ q = '', category = '', sort = 'popular', page = 1 } = {}) =>
    api(`/api/marketplace?${new URLSearchParams({ q, category, sort, page: String(page), per_page: '30' })}`),
  myListings: () => api('/api/marketplace/mine'),
  publish: (body) => api('/api/marketplace', { method: 'POST', body }),
  unpublish: (id) => api(`/api/marketplace/${id}`, { method: 'DELETE' }),
  install: (id) => api(`/api/marketplace/${id}/install`, { method: 'POST' }),
  report: (id, reason) => api(`/api/marketplace/${id}/report`, { method: 'POST', body: { reason } }),
  // For admins: templates that people reported, or hidden ones, with the reports ({ reason, created_at }).
  adminTemplates: ({ reported = false, hidden = false, page = 1, perPage = 30 } = {}) =>
    api(`/api/admin/marketplace?${new URLSearchParams({ ...(reported ? { reported: '1' } : {}), hidden: hidden ? '1' : '0', page: String(page), per_page: String(perPage) })}`),
  moderateTemplate: (id, body) => api(`/api/admin/marketplace/${id}`, { method: 'PATCH', body }),
  deleteTemplate: (id) => api(`/api/admin/marketplace/${id}`, { method: 'DELETE' }),
  modules: () => api('/api/modules'),
  setModule: (id, enabled) => api(`/api/modules/${encodeURIComponent(id)}`, { method: 'PUT', body: { enabled } }),
  adminModules: () => api('/api/admin/modules'),
  setModulePolicy: (id, policy) => api(`/api/admin/modules/${encodeURIComponent(id)}`, { method: 'PUT', body: { policy } }),
  // Custom modules (Admin › Features): install or update from a zip, go back to the previous version, remove. An update
  // says for which module it is. When the zip holds another one, or no newer version, the answer is a question (409, see
  // InstallQuestion.jsx), and `sure` is the yes to it.
  installModule: (file, { id, sure } = {}) => {
    const form = new FormData();
    if (id) form.append('for', id);
    if (sure) form.append('sure', '1');
    form.append('file', file);
    return api('/api/admin/modules/packages', { method: 'POST', form }).then(modulesChanged);
  },
  undoModuleUpdate: (id) => api(`/api/admin/modules/packages/${encodeURIComponent(id)}/undo`, { method: 'POST' }).then(modulesChanged),
  removeModule: (id) => api(`/api/admin/modules/packages/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(modulesChanged),
  moduleAudit: (id) => api(`/api/admin/modules/${encodeURIComponent(id)}/audit`),
  // A module's webhook with its signing secret (admins): see how it is doing, replace the secret, send a test.
  moduleWebhook: (id) => api(`/api/admin/modules/${encodeURIComponent(id)}/webhook`),
  renewWebhookSecret: (id) => api(`/api/admin/modules/${encodeURIComponent(id)}/webhook/secret`, { method: 'POST' }),
  testWebhook: (id) => api(`/api/admin/modules/${encodeURIComponent(id)}/webhook/test`, { method: 'POST' }),
  // Custom modules for the signed-in person: agree to (or take back) what a module asks for, and the calls
  // a module's frame makes through the app (src/modules/custom/bridge.js). Returns the modules list. what: { permissions }, what
  // was on the screen; when the module asks for more by now, that is refused (409 consent_changed, with the new list). Or
  // { optional }, just these of the ones that it can do without.
  moduleConsent: (id, allow, what) => api(`/api/modules/${encodeURIComponent(id)}/consent`, { method: 'POST', body: { allow, ...what } }),
  deleteModuleData: (id) => api(`/api/modules/${encodeURIComponent(id)}/data`, { method: 'DELETE' }),
  moduleCall: (id, method, params) =>
    api(`/api/ext/${encodeURIComponent(id)}/rpc`, { method: 'POST', body: { method, params }, retry: false }),
  // A picture that a module adds to the person's files -> { result: { id, url, width, height, size, mime_type } }.
  moduleUpload: (id, file) => {
    const form = new FormData();
    form.append('file', file);
    return api(`/api/ext/${encodeURIComponent(id)}/uploads`, { method: 'POST', form, retry: false });
  },
  // What is in a zip that a module offers (packages.offer) -> { result: { id, name, version, icon, permissions, slots, size,
  // installed, code } }, or 422 with what is wrong with it. Nothing is kept: to install it, see installModule.
  offeredPackage: (id, file) => {
    const form = new FormData();
    form.append('file', file);
    return api(`/api/ext/${encodeURIComponent(id)}/packages`, { method: 'POST', form, retry: false });
  },
  backups: () => api('/api/admin/backups'),
  runBackup: () => api('/api/admin/backups/run', { method: 'POST' }),
  // onProgress(0..1, bytesSent, bytesTotal) while the file is sent; signal (AbortSignal) cancels it.
  upload: (file, kind, onProgress, signal) =>
    new Promise((resolve, reject) => {
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
        reject(new ApiError(t('Files can be up to {size} MB', { size: MAX_UPLOAD_MB }), 413));
        return;
      }
      const form = new FormData();
      form.append('file', file);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/uploads${kind === 'file' ? '?kind=file' : ''}`);
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      let why = t('Signed out');
      let quiet = null;
      const alive = () => {
        clearTimeout(quiet);
        quiet = setTimeout(() => {
          why = t("Couldn't reach the server");
          xhr.abort();
        }, UPLOAD_QUIET);
      };
      xhr.onloadend = () => clearTimeout(quiet);
      xhr.upload.onprogress = (e) => {
        alive();
        if (e.lengthComputable) onProgress?.(e.loaded / e.total, e.loaded, e.total);
      };
      xhr.onerror = () => reject(new ApiError(navigator.onLine ? t("Couldn't reach the server") : t('Network unavailable'), 0));
      xhr.onload = () => {
        let data = null;
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          /* not JSON */
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          if (!data?.url) return reject(new ApiError(t("Couldn't reach the server"), 0)); // someone else's answer: a hotel's sign-in page
          rememberSize(data.url, data.width, data.height); // so the new picture holds its space at once
          resolve(data);
        } else if (xhr.status === 413) reject(new ApiError(data?.error === 'Storage quota exceeded' ? t('Your storage is full') : t('Files can be up to {size} MB', { size: MAX_UPLOAD_MB }), 413));
        else {
          if (xhr.status === 401 && token) verifySession();
          reject(new ApiError(problem(xhr.status, data, t('Upload failed ({status})', { status: xhr.status })), xhr.status));
        }
      };
      sessionSignal().addEventListener('abort', () => xhr.abort(), { once: true });
      if (signal?.aborted) why = t('Cancelled');
      signal?.addEventListener('abort', () => { why = t('Cancelled'); xhr.abort(); }, { once: true });
      xhr.onabort = () => reject(Object.assign(new ApiError(why, 0), { aborted: true }));
      if (signal?.aborted) {
        xhr.onabort();
        return;
      }
      alive();
      xhr.send(form);
    }),
  // Everything this person uploaded with where the server sees it used, and deleting files for good (Settings › Storage).
  uploads: () => api('/api/uploads?uses=1'),
  deleteUploads: (ids) => api('/api/uploads/delete', { method: 'POST', body: { ids }, retry: true }),
  listUsers: () => api('/api/admin/users'),
  createUser: (body) => api('/api/admin/users', { method: 'POST', body }),
  updateUser: (id, body) => api(`/api/admin/users/${id}`, { method: 'PATCH', body }),
  deleteUser: (id) => api(`/api/admin/users/${id}`, { method: 'DELETE' }),
  // AI apps (MCP)
  oauthRequest: (request) => api(`/api/oauth/request?request=${encodeURIComponent(request)}`),
  oauthConsent: (body) => api('/api/oauth/consent', { method: 'POST', body }),
  aiSettings: () => api('/api/mcp/settings'),
  setAiEnabled: (enabled) => api('/api/mcp/settings', { method: 'PUT', body: { enabled } }).then(modulesChanged),
  setAiCards: (views_enabled) => api('/api/mcp/settings', { method: 'PUT', body: { views_enabled } }),
  aiApps: () => api('/api/mcp/apps'),
  aiActivity: (grantId) => api(`/api/mcp/grants/${grantId}/activity`),
  disconnectAi: (grantId) => api(`/api/mcp/grants/${grantId}`, { method: 'DELETE' }),
  updateAiGrant: (grantId, body) => api(`/api/mcp/grants/${grantId}`, { method: 'PATCH', body }),
  aiTokens: () => api('/api/mcp/tokens'),
  createAiToken: (body) => api('/api/mcp/tokens', { method: 'POST', body }).then(modulesChanged),
  adminMcp: () => api('/api/admin/mcp'),
  setAdminMcp: (enabled) => api('/api/admin/mcp', { method: 'PUT', body: { enabled } }),
  setAdminCards: (cards_mode) => api('/api/admin/mcp', { method: 'PUT', body: { cards_mode } }),
  adminDisconnectAi: (userId) => api(`/api/admin/users/${userId}/mcp`, { method: 'DELETE' }),
};
