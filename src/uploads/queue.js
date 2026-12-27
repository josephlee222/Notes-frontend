// Upload manager: every file added to a note goes through here.
//
// - A file is first stored on this device (store.js), then sent, and only forgotten once it is in its note. So nothing is
//   lost offline, when sending fails, or when the app is closed: what is left goes out the next time the app is open.
// - Big photos are made smaller first (shrink.js), so far fewer bytes go over a phone connection.
// - Two files upload at a time; the rest wait their turn.
// - What may work later (no connection, a server in trouble) is tried again by itself, with growing pauses. What the server
//   refuses (too big, storage full) says why and waits for the person.
// - Uploads belong to the app, not to the open editor: leaving the note doesn't stop them. When a file
//   finishes, the open editor for its note inserts it at the caret (registerInserter); if that note
//   isn't open any more, the file is added at the end of the note. A note that can't take it (in Trash, locked) gets it
//   when it can again.
// - Files picked together are inserted in the order they were picked, whichever finishes first.
// - With several windows open, each file belongs to one of them (claim), and to another once that one is closed.
//
// useUploads(noteId) gives the editor the note's jobs for its progress card. A job is what the store keeps of a file, and:
//   state   'waiting'     for its turn, or for a connection
//           'preparing', 'uploading', 'processing'   on its way
//           'held'        it failed and is tried again in a moment; `status` says how
//           'refused'     the server won't have it; `refused` says why
//           'sent'        on the server (`res` is its answer), on its way into the note
//           'stuck'       on the server or not, but the note can't take it; `stuck` says why: 'trash', 'locked', 'view', 'gone'
//   kept    whether it is stored on this device; undefined while that is under way
import { useSyncExternalStore } from 'react';
import { Api, getToken } from '../api';
import { holdUpdate } from '../appUpdate';
import { attachmentMarkdown } from '../components/attachments';
import { getNote } from '../db';
import { msg, t, tn } from '../i18n';
import { isLocked } from '../lockedText';
import { owns, updateNote } from '../notes';
import { accountChanged, currentAccount, sessionSignal, signingOut } from '../session';
import { onNotesChanged } from '../sync';
import { shrinkPhoto } from './shrink';
import { allFiles, bytesOf, changeFile, dropFile, getFile, onFiles, putFile, showFiles } from './store';

const CONCURRENCY = 2;
const MEDIA = /^(image\/(jpeg|png|gif|webp)|audio\/)/;
const RATE_WINDOW_MS = 4000;
const PAUSES = [5, 15, 45, 120, 300, 900]; // seconds before it is tried again, after each failure
const ORDER_TRIES = 3; // a file that failed this often no longer holds up those picked after it
const LATE = 10_000; // after this the person is doing something else: the file goes in without taking them to it
const FRESH = 7 * 86_400_000; // the server clears out files that are in no note: after a while they are sent anew

let jobs = []; // in the order they were added
const listeners = new Set();
const inserters = new Map(); // noteId -> insert(markdown, url, late), see registerInserter
let running = 0;
let tell = () => {}; // shows a message: tell(text, action)
const tellShow = (text) => tell(text, { label: t('Show'), onClick: showFiles });

function emit() {
  jobs = [...jobs];
  listeners.forEach((l) => l());
}

function patch(job, changes) {
  Object.assign(job, changes);
  emit();
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const EMPTY = [];
const byNote = new Map(); // noteId -> [jobs snapshot, filtered list], so the hook returns stable arrays
function jobsFor(noteId) {
  const cached = byNote.get(noteId);
  if (cached && cached[0] === jobs) return cached[1];
  const list = jobs.filter((j) => j.noteId === noteId);
  const value = list.length ? list : EMPTY;
  byNote.set(noteId, [jobs, value]);
  return value;
}

/** The files on their way into this note, or all of them (those this window sees to). */
export function useUploads(noteId) {
  return useSyncExternalStore(subscribe, () => (noteId ? jobsFor(noteId) : jobs));
}

/** Being worked on right now, as opposed to waiting for something. */
export const isActive = (job) => ['preparing', 'uploading', 'processing', 'sent'].includes(job.state);
holdUpdate(() => jobs.some((j) => isActive(j) || !j.kept));
/** Whether files are still on their way into this note. */
export const uploadsInto = (noteId) => jobs.some((j) => j.noteId === noteId);

/**
 * The open editor for noteId inserts finished files at its caret: insert(markdown, url, late) resolves to true once the
 * note is stored with it, false when this page can't take it, and null when it can't just now (a word is being typed).
 * `late`: so long after the file was added that the page shouldn't jump to it. Returns an unregister function.
 */
export function registerInserter(noteId, insert) {
  inserters.set(noteId, insert);
  unstick();
  return () => {
    if (inserters.get(noteId) === insert) inserters.delete(noteId);
  };
}

export function markdownFor(res, file) {
  if (res.kind === 'file') return attachmentMarkdown(res, file);
  const name = (file?.name || '').replace(/\.[^.]+$/, '').replace(/[[\]\n]/g, ' ');
  const alt = name || (res.kind === 'audio' ? t('recording', { ctx: 'name' }) : t('image', { ctx: 'name' }));
  return res.kind === 'audio' ? `![🎤 ${alt}](${res.url})` : `![${alt}](${res.url})`;
}

// Bytes per second over the last few seconds of progress events.
function rate(samples) {
  if (samples.length < 2) return 0;
  const a = samples[0];
  const b = samples[samples.length - 1];
  const dt = (b.at - a.at) / 1000;
  return dt >= 0.5 ? (b.loaded - a.loaded) / dt : 0;
}

// ---- Which files this window sees to ----

const seen = new Set(); // the stored files this window has, or waits for another window to let go of

/** Runs mine(done) once no other window has this file. It is this window's until done(), or until the window goes. */
function claim(id, mine) {
  seen.add(id);
  if (!globalThis.navigator?.locks) return mine(() => {}); // (Without HTTPS. Two windows may both send it then: see send.)
  return navigator.locks.request(`notes-file-${id}`, { signal: sessionSignal() }, () => new Promise((done) => mine(done))).catch(() => {});
}

// Signed out, here or in another window: what waits must not go to the next account. (The store is cleared with the rest
// of the account's data, see session.js. When the session only ended, the files wait here for the same person.)
let watched = null;
function watchSession() {
  const signal = sessionSignal();
  if (signal === watched) return;
  watched = signal;
  signal.addEventListener('abort', () => jobs.forEach((j) => letGo(j)), { once: true });
}

// Takes it off the list. `cleared`: the wait until it is out of the store, when no other window may take it on.
function letGo(job, cleared) {
  job.gone = true;
  job.ctrl?.abort();
  clearTimeout(job.timer);
  jobs = jobs.filter((j) => j !== job);
  emit();
  Promise.resolve(cleared).finally(() => {
    seen.delete(job.id);
    job.done?.();
  });
}

/** Takes on the stored files that no other window sees to, and tries what is waiting. notify(text, action) shows a message. */
export async function resumeUploads(notify) {
  tell = notify;
  await takeOn();
  wake();
}

async function takeOn() {
  if (!getToken() || signingOut() || accountChanged() || currentAccount() == null) return;
  watchSession();
  const signal = sessionSignal();
  for (const info of await allFiles().catch(() => [])) {
    if (signal.aborted) return;
    // Someone else's, from before this version of the app: an older one doesn't clear them at sign-out.
    if (String(info.user) !== String(currentAccount())) dropFile(info.id).catch(() => {});
    else if (!seen.has(info.id))
      claim(info.id, async (done) => {
        const now = await getFile(info.id).catch(() => null);
        if (!now || signal.aborted) {
          seen.delete(info.id); // the other window has seen to it
          return done();
        }
        const job = { ...now, kept: true, total: now.size, sent: 0, rate: 0, tries: 0, done };
        job.state = job.stuck ? 'stuck' : job.refused ? 'refused' : stage(job);
        jobs.push(job);
        jobs.sort((a, b) => a.at - b.at);
        emit();
        next();
        unstick();
        return undefined;
      });
  }
}
onFiles(takeOn);

// ---- Sending ----

export const canSend = () => navigator.onLine !== false && !!getToken() && !signingOut() && !accountChanged();

function next() {
  settle();
  if (!canSend()) return;
  for (const job of jobs) {
    if (running >= CONCURRENCY) break;
    if (job.state === 'waiting' && job.kept !== undefined) send(job);
  }
}

/** What was held up by the connection or the server goes now. */
function wake() {
  jobs.filter((j) => j.state === 'held').forEach(again);
  next();
}
function again(job) {
  clearTimeout(job.timer);
  patch(job, { state: 'waiting' });
}

async function fileOf(job) {
  if (!job.kept) return job.file;
  const bytes = await bytesOf(job.id);
  if (!bytes) throw Object.assign(new Error(t("This file isn't on this device any more")), { status: 404 });
  return new File([bytes], job.name, { type: job.type, lastModified: job.modified });
}

async function send(job) {
  running++;
  const { signal } = (job.ctrl = new AbortController());
  patch(job, { state: 'uploading', sent: 0, rate: 0, total: job.size, originalSize: null, startedAt: performance.now() });
  try {
    const why = await whyNot(job.noteId);
    if (why) return stick(job, why);
    let file = await fileOf(job);
    const media = MEDIA.test(file.type);
    if (media && file.type.startsWith('image/')) {
      patch(job, { state: 'preparing' });
      file = await shrinkPhoto(file);
      if (file.size !== job.size) patch(job, { originalSize: job.size, total: file.size });
    }
    if (signal.aborted) return undefined;
    patch(job, { state: 'uploading', startedAt: performance.now() });
    const samples = [];
    const res = await Api.upload(
      file,
      media ? undefined : 'file',
      (pct, loaded, total) => {
        const now = performance.now();
        samples.push({ at: now, loaded });
        while (samples.length > 2 && now - samples[0].at > RATE_WINDOW_MS) samples.shift();
        patch(job, { sent: loaded, total, state: loaded >= total ? 'processing' : 'uploading', rate: rate(samples) });
      },
      signal,
    );
    const got = { res, sentAt: Date.now() };
    // Stored before it goes in the note, so that a page that ends in between doesn't send it again. The first answer
    // counts: whatever happens, there is one address that can get into the note.
    const info = job.kept ? await changeFile(job.id, (now) => (now.res ? null : { ...now, ...got })).catch(() => got) : got;
    if (signal.aborted) return undefined;
    if (!info) return letGo(job); // seen to by another window
    patch(job, { state: 'sent', res: info.res, sentAt: info.sentAt });
  } catch (e) {
    if (!signal.aborted && !job.gone) failed(job, e);
  } finally {
    running--;
    next();
  }
  return undefined;
}

// No answer, or one that says more about the server than about the file.
const passing = (status) => !status || [401, 408, 425, 429].includes(status) || status >= 500;

function failed(job, e) {
  if (passing(e.status)) {
    const tries = job.tries + 1;
    const pause = PAUSES[Math.min(tries, PAUSES.length) - 1] * (800 + Math.random() * 400);
    job.timer = setTimeout(() => {
      again(job);
      next();
    }, pause);
    patch(job, { state: 'held', tries, status: e.status || 0 });
    if (tries > 1 || !navigator.onLine) return;
    const { name } = job;
    tellShow(job.kept ? t("Couldn't send {name} yet. It's kept on this device and tried again.", { name }) : t("Couldn't send {name} yet. Keep the app open: this device has no room to store it.", { name }));
    return;
  }
  keepWord(job, { refused: e.message });
  patch(job, { state: 'refused' });
  tellShow(t("Couldn't add {name}: {error}", { name: job.name, error: e.message }));
}

// Says something about the job, also for the next time the app starts.
function keepWord(job, words) {
  Object.assign(job, words);
  if (job.kept) changeFile(job.id, (now) => ({ ...now, ...words })).catch(() => {});
}

// ---- Into the note ----

/** Why the stored note can't take a file: 'gone' (deleted, or no longer shared with this person), 'trash', 'view',
 *  'locked' (its text can only be changed while it is open), or null when it can. */
function refusal(n) {
  if (!n || n.purge || (n.deleted && !owns(n))) return 'gone';
  if (n.deleted) return 'trash';
  if (n.permission === 'view') return 'view';
  return isLocked(n) ? 'locked' : null;
}
const whyNot = async (noteId) => (inserters.has(noteId) ? null : refusal(await getNote(noteId)));

/** In plain words, for the list of files. */
export const STUCK = {
  gone: msg("Its note was deleted, or isn't shared with you any more."),
  trash: msg('Its note is in Trash. Restore the note and the file goes in.'),
  view: msg("You can't edit its note any more."),
  locked: msg('Its note is locked. Open the note and the file goes in.'),
};

function stick(job, why) {
  const news = job.stuck !== why;
  if (news) keepWord(job, { stuck: why });
  patch(job, { state: 'stuck' });
  if (news) tellShow(t("Couldn't add {name}: {error}", { name: job.name, error: t(STUCK[why]) }));
}

// The note may take it by now: it was restored, or is open.
async function unstick() {
  for (const job of jobs.filter((j) => j.state === 'stuck')) {
    if ((await whyNot(job.noteId)) || job.state !== 'stuck') continue;
    keepWord(job, { stuck: null });
    patch(job, { state: stage(job) });
    next();
  }
}
onNotesChanged(() => jobs.some((j) => j.state === 'stuck') && unstick());

// Where a file goes on from. (What it was refused or stuck for is over.)
function stage(job) {
  if (job.res && Date.now() - job.sentAt > FRESH) keepWord(job, { res: null });
  return job.res ? 'sent' : 'waiting';
}

// Files picked together go in in that order. One that needs the person, or keeps failing, lets the others past.
const holdsUp = (j) => !['refused', 'stuck'].includes(j.state) && j.tries < ORDER_TRIES;
const itsTurn = (job) => !jobs.some((j) => j.batch === job.batch && j.at < job.at && holdsUp(j));

let settling = Promise.resolve();
const settle = () => (settling = settling.then(deliverAll).catch((e) => console.warn('adding a file failed', e)));
async function deliverAll() {
  for (let job; (job = jobs.find((j) => j.state === 'sent' && !j.later && itsTurn(j))); ) {
    const { noteId, res } = job;
    const markdown = markdownFor(res, job);
    const insert = inserters.get(noteId);
    const done = insert ? await insert(markdown, res.url, Date.now() - job.at > LATE) : false;
    if (done === null) {
      job.later = setTimeout(() => {
        job.later = null;
        settle();
      }, 1000);
      continue;
    }
    const why = done ? null : await append(noteId, markdown, res.url);
    if (why) stick(job, why);
    else letGo(job, job.kept && dropFile(job.id).catch(() => {}));
  }
}

// Its note isn't open: the file goes at the end. Resolves to why it can't, or null.
async function append(noteId, markdown, url) {
  let why = 'gone';
  let there = false;
  const n = await updateNote(noteId, (now) => {
    why = refusal(now);
    there = !why && (now.content || '').includes(url); // the app was closed just after it went in
    if (why || there) return null;
    const sep = !now.content ? '' : now.content.endsWith('\n') ? '\n' : '\n\n';
    return { content: `${now.content || ''}${sep}${markdown}\n` };
  });
  if (n) {
    const title = n.title || t('Untitled');
    tell(markdown.startsWith('[📎') ? t('Added a file to “{title}”', { title }) : t('Added a picture to “{title}”', { title }));
  }
  return why;
}

// ---- What people do ----

/** Adds files to a note. notify(text, action) shows a message (what couldn't be added, or "added" when the note was closed). */
export function addUploads(noteId, files, { notify } = {}) {
  if (notify) tell = notify;
  if (!getToken() || signingOut() || accountChanged()) return;
  const at = Date.now();
  const batch = crypto.randomUUID?.() || String(Math.random());
  put([...files].map((file, i) => ({ file, noteId, batch, at: at + i / 1000 })));
  if (!navigator.onLine) tell(tn(files.length, "You're offline. The file goes in the note when you're back online.", "You're offline. The files go in the note when you're back online."));
}

let storing = Promise.resolve();
function put(list) {
  watchSession();
  const signal = sessionSignal();
  const user = currentAccount();
  for (const { file, ...rest } of list) {
    const name = file.name || t('file', { ctx: 'name' });
    const info = { id: `${rest.batch}-${rest.at}-${Math.random().toString(36).slice(2, 6)}`, user, name, type: file.type, size: file.size, modified: file.lastModified, ...rest };
    const job = { ...info, file, state: info.res ? 'sent' : 'waiting', total: info.size, sent: 0, rate: 0, tries: 0 };
    jobs.push(job);
    claim(info.id, (done) => (job.gone ? done() : (job.done = done)));
    // One after another: all of them at once could be more than a phone has room for.
    storing = storing.then(async () => {
      if (job.gone) return;
      const bytes = await file.arrayBuffer().catch(() => null);
      if (job.gone || signal.aborted) return;
      if (!bytes) {
        letGo(job);
        tell(t("Couldn't read {name}", { name }));
        return;
      }
      job.kept = await putFile(info, bytes).then(
        () => true,
        (e) => (console.warn('keeping the file failed', e), false), // no room: it is sent all the same, and lost if the page is closed
      );
      if (job.gone) dropFile(job.id).catch(() => {}); // cancelled meanwhile
      patch(job, {});
      next();
    });
  }
  jobs.sort((a, b) => a.at - b.at);
  emit();
}

const find = (id) => jobs.find((j) => j.id === id);

/** Cancels it, or takes it off the list. Gives a function that puts it back. */
export function removeUpload(id) {
  const job = find(id);
  const file = fileOf(job).catch(() => null);
  letGo(job, job.kept && file.then(() => dropFile(id)).catch(() => {}));
  return async () => {
    const { noteId, batch, at, res, sentAt } = job;
    const back = await file;
    if (back && getToken() && !accountChanged()) put([{ file: back, noteId, batch, at, res, sentAt }]);
  };
}

export function retryUpload(id) {
  const job = find(id);
  if (!job) return;
  clearTimeout(job.timer);
  if (job.refused || job.stuck) keepWord(job, { refused: null, stuck: null });
  patch(job, { state: stage(job), tries: 0 });
  next();
}

export const fileOfUpload = (id) => fileOf(find(id));

// ---- When to try again ----

if (typeof window !== 'undefined') {
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake());
  // Files are stored within a moment. One that couldn't be is lost with the page: ask first.
  window.addEventListener('beforeunload', (e) => {
    if (jobs.every((j) => j.kept)) return;
    e.preventDefault();
    e.returnValue = ''; // older engines need it set
  });
}
