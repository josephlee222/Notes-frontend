// What is in a module, as the app's server says it (app/modules/custom in the backend): for the module in the preview, and for a
// package that it offers itself (packages.offer). Nothing is checked here: pack.mjs does that, and the server.

const host = (url) => String(url).replace(/^https?:\/\//, '').replace(/\/.*/, '');
/** module.json as the app gets it. (The permissions are in the server's words, see asks() in app/modules/custom/__init__.py.) */
export const infoOf = (manifest) => ({
  ...manifest,
  permissions: [...(manifest.permissions || []).filter((p) => p !== 'ui').map((p) => (p === 'webhooks' && manifest.webhook ? `webhooks:${manifest.webhook.include || 'ids'}:${host(manifest.webhook.url)}` : p)), ...(manifest.network || []).map((url) => `network:${host(url)}`)],
  optional: manifest.optionalPermissions || [],
  slots: (manifest.slots || []).map((slot) => ({ title: slot.type === 'codeblock' ? `${manifest.name} block` : manifest.name, ...slot, entry: slot.entry || manifest.entry || 'index.html' })),
});

/** The files of a zip: a Map of their names to a function that gives one as a Blob. */
async function filesOf(zip) {
  const view = new DataView(await zip.arrayBuffer());
  const two = (at) => view.getUint16(at, true);
  const four = (at) => view.getUint32(at, true);
  let end = view.byteLength - 22;
  while (four(end) !== 0x06054b50) end--; // (the list of what is in it, which is at the end; without one this throws)
  const files = new Map();
  for (let at = four(end + 16), left = two(end + 10); left--; at += 46 + two(at + 28) + two(at + 30) + two(at + 32)) {
    const [packed, size, head] = [two(at + 10), four(at + 20), four(at + 42)];
    const name = new TextDecoder().decode(new Uint8Array(view.buffer, at + 46, two(at + 28)));
    const from = head + 30 + two(head + 26) + two(head + 28);
    const body = zip.slice(from, from + size);
    files.set(name, () => (packed ? new Response(body.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : body));
  }
  return files;
}

const dataUrl = (blob, type) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(new Blob([blob], { type }));
  });

// What was asked for, by the id of the module: for as long as the page is open.
const asks = new Map();
/** Asks.ask and Asks.takeBack (src/modules/packageAsks.js), and packages.asked of the SDK. */
export async function askFor(via, zip) {
  const { id, name, name_localized, version } = (await lookAt(via, zip)).result;
  const ask = { ask: crypto.randomUUID(), id, name, name_localized, version, state: 'waiting', answer: '', asked_at: new Date().toISOString(), decided_at: null, seen: false };
  asks.set(id, ask);
  return ask;
}
export async function takeBack(which) {
  for (const [id, { ask }] of asks) if (ask === which) asks.delete(id);
  return [...asks.values()];
}
export const askedFor = () => [...asks.values()].map(({ ask: _ask, ...rest }) => rest).reverse();
/** As an admin does it: 'installed' or 'declined', and a few words. */
export const decide = (id, state, answer = '') => asks.set(id, { ...asks.get(id), state, answer, decided_at: new Date().toISOString() }).get(id);

/** What Api.offeredPackage gives for a package. */
export async function lookAt(id, zip) {
  try {
    const files = await filesOf(zip);
    const manifest = JSON.parse(await (await files.get('module.json')()).text());
    const icon = files.has(manifest.icon) ? await dataUrl(await files.get(manifest.icon)(), manifest.icon.endsWith('.svg') ? 'image/svg+xml' : 'image/png') : null;
    return { result: { ...infoOf(manifest), icon, files: files.size - 1, size: zip.size, code: null, installed: null, asked: asks.get(manifest.id) || null } };
  } catch (e) {
    throw Object.assign(new Error(`The preview can't read this package: ${e.message}`), { code: 'bad_package' });
  }
}
