// Upload checks: photos are made smaller (and stay upright) before they are sent, files picked together
// land in the note in the order picked, uploads go on after the note is closed, Cancel works, and a file
// the server can't take yet waits on the device, also when the app is opened anew.
// Test files are made on the fly (a generated photo, random bytes): nothing from real notes.
//   PERF_APP=... PERF_API=... PERF_USER=... PERF_PASSWORD=... node scripts/perf/uploads.mjs [engine] [phone|desktop] [shots-dir]
//   ... node scripts/perf/uploads.mjs bench <old app url> [shots-dir]   time a photo upload on a throttled link (Chromium)
import { BASE, USERS, apiLogin, contextOptions, engines, login, throttle } from './lib.mjs';

const ana = await apiLogin(USERS.ana);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A 4000 x 3000 photo-like JPEG (smooth light plus sensor-like noise), stored sideways with an EXIF
// "rotate 90°" tag, as phone cameras do. Shown upright it is 3000 x 4000.
async function makePhoto(page) {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 4000;
    c.height = 3000;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 4000, 3000);
    g.addColorStop(0, '#d9a441');
    g.addColorStop(0.5, '#3d6b8c');
    g.addColorStop(1, '#1f2a1c');
    x.fillStyle = g;
    x.fillRect(0, 0, 4000, 3000);
    for (let i = 0; i < 400; i++) {
      x.fillStyle = `hsla(${(i * 37) % 360},60%,${30 + (i % 50)}%,0.35)`;
      x.beginPath();
      x.arc((i * 997) % 4000, (i * 613) % 3000, 30 + (i % 200), 0, 7);
      x.fill();
    }
    const img = x.getImageData(0, 0, 4000, 3000);
    let s = 1;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1103515245 + 12345) >>> 0;
      const n = ((s >>> 16) % 25) - 12;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    x.putImageData(img, 0, 0);
    const jpg = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92))).arrayBuffer());
    // SOI, then an APP1 Exif segment with Orientation = 6, then the rest of the file.
    const app1 = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
    const out = new Uint8Array(jpg.length + app1.length);
    out.set(jpg.subarray(0, 2), 0);
    out.set(app1, 2);
    out.set(jpg.subarray(2), 2 + app1.length);
    let bin = '';
    for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode(...out.subarray(i, i + 0x8000));
    return btoa(bin);
  });
  return { name: 'holiday.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
}

const bytes = (n, name, mimeType = 'application/zip') => ({ name, mimeType, buffer: Buffer.from(Array.from({ length: n }, (_, i) => (i * 7919) % 251)) });

// Records each upload's body size, and holds chosen ones back for a while so states can be seen.
function watchUploads(page) {
  const seen = []; // upload bodies Playwright can see (not in WebKit)
  const hold = new Map(); // file name -> ms
  const net = { seen, hold, down: false }; // down: the server answers 503
  page.route('**/api/uploads*', async (route) => {
    if (net.down) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    const req = route.request();
    const body = req.postDataBuffer();
    const name = /filename="([^"]+)"/.exec(body?.toString('latin1') || '')?.[1];
    seen.push({ name, bytes: body?.length || 0 });
    const ms = hold.get(name);
    if (ms) await sleep(ms);
    await route.continue();
  });
  return net;
}

async function openNewNote(page, title) {
  const n = await ana('POST', '/notes', { title, content: 'Uploads go below.' });
  // In-app navigation (not page.goto), so "back" stays in the app as it does for a person.
  await page.evaluate((path) => {
    history.pushState({}, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  }, `/note/${n.id}`);
  await page.locator('.wysiwyg').waitFor();
  await page.waitForTimeout(600);
  await page.locator('.wysiwyg p').last().click();
  return n;
}

const content = async (id) => (await ana('GET', `/notes/${id}`)).content;
async function waitFor(fn, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) return v;
    await sleep(250);
  }
}

if (process.argv[2] === 'bench') {
  // Same 12 MP photo, picked into a note, on a throttled 4 Mbit/s uplink (Chromium): until it is in the note.
  const old = process.argv[3];
  const b = await engines.chromium.launch();
  for (const [label, base] of [['before', old], ['after', BASE]]) {
    const ctx = await b.newContext(contextOptions('chromium', 'phone'));
    const page = await ctx.newPage();
    process.env.PERF_APP = base;
    await page.goto(base + '/');
    await page.locator('input[autocomplete=username]').fill(USERS.ana);
    await page.locator('input[type=password]').first().fill(process.env.PERF_PASSWORD);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.waitForFunction(() => !!document.querySelector('.MuiCard-root'), null, { timeout: 60000 });
    const photo = await makePhoto(page);
    const n = await ana('POST', '/notes', { title: `Bench ${label}`, content: 'x' });
    await page.goto(`${base}/note/${n.id}`);
    await page.locator('.wysiwyg').waitFor();
    await page.waitForTimeout(800);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 20e6 / 8, uploadThroughput: 4e6 / 8 });
    const t0 = Date.now();
    await page.locator('input[type=file][accept^="image"]').setInputFiles(photo);
    if (process.argv[4] && label === 'after') {
      await page.waitForTimeout(1800); // speed and time left show once the rate has settled
      await page.screenshot({ path: `${process.argv[4]}/chromium-phone-throttled.png` });
    }
    await page.waitForFunction(() => document.querySelectorAll('.wysiwyg img').length > 0, null, { timeout: 120000 });
    const sent = (await ana('GET', '/uploads')).images[0].size;
    console.log(`${label}: ${((Date.now() - t0) / 1000).toFixed(1)} s, sent ${(sent / 1e6).toFixed(2)} MB of ${(photo.buffer.length / 1e6).toFixed(2)} MB`);
    await throttle(cdp, false);
    await ana('DELETE', `/notes/${n.id}`);
    await ctx.close();
  }
  await b.close();
  process.exit(0);
}

const eng = process.argv[2] || 'chromium';
const profile = process.argv[3] || 'phone';
const shots = process.argv[4];
const b = await engines[eng].launch();
const ctx = await b.newContext({ ...contextOptions(eng, profile), colorScheme: profile === 'desktop' ? 'dark' : 'light' });
const page = await ctx.newPage();
const fails = [];
const check = (ok, what, info = '') => {
  console.log(`${eng} ${profile} ${ok ? 'ok  ' : 'FAIL'} ${what}${info ? ` ${info}` : ''}`);
  if (!ok) fails.push(what);
};
// Sign-in waits for a note card, so the account needs at least one note.
if (!(await ana('GET', '/notes')).notes?.length) await ana('POST', '/notes', { title: 'Upload checks', content: 'Kept so sign-in has a card.' });
await login(page);
const photo = await makePhoto(page);
const net = watchUploads(page);
const made = [];

// 1. A big photo is made smaller and stays upright; the progress card shows while it uploads.
let n = await openNewNote(page, 'Upload: photo');
made.push(n.id);
net.hold.set('holiday.jpg', 2500);
const imageInput = page.locator('input[type=file][accept^="image"]');
await imageInput.setInputFiles(photo);
const card = page.locator('[role=group][aria-label^="Uploading"]');
await card.waitFor({ timeout: 10000 });
await page.waitForTimeout(700);
if (shots) await page.screenshot({ path: `${shots}/${eng}-${profile}-progress.png` });
check(await card.getByText('holiday.jpg').isVisible(), 'progress card names the file');
await page.waitForFunction(() => document.querySelectorAll('.wysiwyg img').length > 0, null, { timeout: 30000 });
// Sizes as the server stored them (WebKit doesn't show upload bodies to Playwright).
const stored = async (prefix) => (await ana('GET', '/uploads')).images.find((i) => i.original_name.startsWith(prefix));
const up = await stored('holiday');
check(up && up.size < photo.buffer.length * 0.4, 'photo sent smaller', `${(photo.buffer.length / 1e6).toFixed(1)} MB -> ${((up?.size || 0) / 1e6).toFixed(2)} MB`);
check(up && up.width === 1920 && up.height === 2560, 'photo upright, 2560 px long side', up ? `${up.width}x${up.height} ${up.mime_type}` : '');
await waitFor(async () => (await card.count()) === 0, 5000);
check((await card.count()) === 0, 'progress card goes away');

// 2. Several files picked together land in the order picked, even when a later one finishes first.
n = await openNewNote(page, 'Upload: order');
made.push(n.id);
net.hold.set('first.zip', 2500);
net.hold.set('second.pdf', 1500);
await page.locator('input[type=file]:not([accept])').setInputFiles([bytes(1_500_000, 'first.zip'), bytes(40_000, 'second.pdf', 'application/pdf'), bytes(30_000, 'third.txt', 'text/plain')]);
await page.waitForTimeout(600);
const waiting = await card.getByText('Waiting…').count();
check(waiting === 1, 'third file waits its turn (two at a time)', `waiting=${waiting}`);
const order = await waitFor(async () => {
  const c = await content(n.id);
  const i = ['first.zip', 'second.pdf', 'third.txt'].map((f) => c.indexOf(f));
  return i.every((x) => x >= 0) && i;
});
check(order && order[0] < order[1] && order[1] < order[2], 'files land in the order picked', JSON.stringify(order));

// 3. Closing the note doesn't lose a file that is still uploading.
n = await openNewNote(page, 'Upload: leave');
made.push(n.id);
net.hold.set('leave.zip', 2500);
await page.locator('input[type=file]:not([accept])').setInputFiles(bytes(200_000, 'leave.zip'));
await card.waitFor();
await page.evaluate(() => history.back());
const added = await waitFor(async () => (await content(n.id)).includes('leave.zip'));
check(!!added, 'file added after the note was closed');
const toast = await page.getByText(/^Added a file to/).isVisible().catch(() => false);
check(toast, 'says where the file went');

// 4. Cancel stops an upload and nothing is added.
n = await openNewNote(page, 'Upload: cancel');
made.push(n.id);
net.hold.set('cancel.zip', 3000);
await page.locator('input[type=file]:not([accept])').setInputFiles(bytes(200_000, 'cancel.zip'));
await card.getByRole('button', { name: 'Cancel upload of cancel.zip' }).click();
await page.waitForTimeout(4500);
check(!(await content(n.id)).includes('cancel.zip') && (await card.count()) === 0, 'cancel adds nothing');

// 5. With "Make photos smaller" off, the original is sent.
await page.evaluate(() => localStorage.setItem('notes.pref.shrinkPhotos', 'false'));
n = await openNewNote(page, 'Upload: original');
made.push(n.id);
await imageInput.setInputFiles({ ...photo, name: 'original.jpg' });
await page.waitForFunction(() => document.querySelectorAll('.wysiwyg img').length > 0, null, { timeout: 30000 });
const orig = await stored('original');
check(orig && orig.size === photo.buffer.length, 'setting off sends the original');
await page.evaluate(() => localStorage.removeItem('notes.pref.shrinkPhotos'));

// 6. A file the server can't take yet waits on the device, and goes in by itself after the app is opened anew.
n = await openNewNote(page, 'Upload: later');
made.push(n.id);
net.down = true;
await page.locator('input[type=file]:not([accept])').setInputFiles(bytes(200_000, 'later.zip'));
await card.getByRole('button', { name: 'later.zip, file options' }).waitFor();
if (shots) await page.screenshot({ path: `${shots}/${eng}-${profile}-waiting.png` });
check((await content(n.id)) === 'Uploads go below.', 'a file that waits is not in the text');
net.down = false;
await page.reload();
const later = await waitFor(async () => (await content(n.id)).includes('later.zip'));
await page.waitForTimeout(1500);
check(later && (await content(n.id)).split('later.zip').length === 2, 'a file that waited goes in once, after a reload');

for (const id of made) await ana('DELETE', `/notes/${id}`).catch(() => {});
await b.close();
if (fails.length) process.exitCode = 1;
